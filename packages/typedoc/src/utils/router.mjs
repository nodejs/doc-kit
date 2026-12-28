import { basename } from 'node:path';

import { validateNonEmptyString } from '@doc-kit/core/utils/validation.mjs';
import { slug } from 'github-slugger';
import { KindRouter, PageKind, ReflectionKind } from 'typedoc';

import { entryHeading } from '../render/entries.mjs';
import {
  declarationOf,
  membersOf,
  referencedType,
  signaturesOf,
  typeOf,
} from './reflections.mjs';

/**
 * The types documented on the page of the one member with a page of its own
 * using them, as `boolean | TreeshakeOptions` uses `TreeshakeOptions`, by
 * type: such a type's members have no other use worth a page.
 *
 * @param {Array<import('typedoc').DeclarationReflection>} members
 */
const inlinedTypes = members => {
  const users = Map.groupBy(members, member => referencedType(typeOf(member)));

  /** @type {Map<import('typedoc').Reflection, import('typedoc').DeclarationReflection>} */
  const inlined = new Map();

  /**
   * Whether a member is documented on a type's page. Inlining the type on it
   * (`ListNode` on its own `next`) would leave neither with a page.
   *
   * @param {import('typedoc').DeclarationReflection | undefined} member
   * @param {import('typedoc').Reflection} type
   * @returns {boolean}
   */
  const isOnPageOf = (member, type) =>
    member !== undefined &&
    (member.parent === type || isOnPageOf(inlined.get(member.parent), type));

  for (const [type, [member, ...others]] of users) {
    if (
      // Members that don't refer to a type are grouped under `undefined`
      type &&
      // Only one member uses it
      !others.length &&
      // It has members to document
      membersOf(type).length &&
      // That member isn't itself documented on the type's page
      !isOnPageOf(member, type)
    ) {
      inlined.set(type, member);
    }
  }

  return inlined;
};

/**
 * TypeDoc's kind router (`classes/Watcher.md`), writing Markdown files. The
 * members of `docKitMemberPages` types get a page of their own
 * (`interfaces/BuildOptions.input.md`), which documents the type only they
 * use, `docKitUrlAdapter` adapts the URLs, and members are anchored where
 * doc-kit anchors their headings.
 */
export class DocKitRouter extends KindRouter {
  extension = '.md';

  /**
   * The types documented on a member's page, by type (see `inlinedTypes()`)
   *
   * @type {Map<import('typedoc').Reflection, import('typedoc').DeclarationReflection>}
   */
  inlined = new Map();

  /** @param {import('typedoc').ProjectReflection} project */
  buildPages(project) {
    // Anchors are named after the members documenting them, so these come first
    const members = project
      .getReflectionsByKind(ReflectionKind.SomeMember)
      .filter(member => this.isMemberPage(member));

    this.inlined = inlinedTypes(members);

    return super.buildPages(project);
  }

  /**
   * Whether a reflection is a member with a page of its own. Inherited members
   * have none: they are documented where they are declared.
   *
   * @param {import('typedoc').RouterTarget} target
   */
  isMemberPage(target) {
    const owner = target.parent;

    return Boolean(
      target.isDeclaration?.() &&
      target.kindOf(ReflectionKind.SomeMember) &&
      declarationOf(target) === target &&
      owner?.kindOf(ReflectionKind.ClassOrInterface) &&
      owner.parent?.kindOf(ReflectionKind.ExportContainer) &&
      this.application.options
        .getValue('docKitMemberPages')
        .includes(owner.name)
    );
  }

  /** @param {import('typedoc').RouterTarget} target */
  getPageKind(target) {
    return this.isMemberPage(target)
      ? PageKind.Reflection
      : super.getPageKind(target);
  }

  /**
   * A page's URL before `docKitUrlAdapter`: TypeDoc's (`interfaces/BuildOptions`),
   * or its owner's and its name for a member (`interfaces/BuildOptions.input`).
   *
   * @param {import('typedoc').Reflection} reflection
   */
  getDefaultUrl(reflection) {
    if (!this.isMemberPage(reflection)) {
      return super.getIdealBaseName(reflection);
    }

    const owner = super.getIdealBaseName(reflection.parent);

    return `${owner}.${this.getUrlSafeName(reflection.name)}`;
  }

  /** @param {import('typedoc').Reflection} reflection */
  getIdealBaseName(reflection) {
    const url = this.getDefaultUrl(reflection);
    const adapt = this.application.options.getValue('docKitUrlAdapter');

    if (!adapt) {
      return url;
    }

    return validateNonEmptyString(
      adapt(url, reflection),
      `URL from \`docKitUrlAdapter\` for "${url}"`
    );
  }

  /** @param {import('typedoc').Reflection} target */
  createAnchor(target) {
    if (target.isSignature()) {
      return slug(entryHeading(this, target.parent, target));
    }

    if (target.isDeclaration()) {
      const [signature] = signaturesOf(target);

      return slug(entryHeading(this, target, signature));
    }

    return slug(target.name);
  }

  /**
   * The member with a page of its own a member is, or inherits
   * (`WatchOptions.input` inherits `BuildOptions.input`).
   *
   * @param {import('typedoc').DeclarationReflection} member
   */
  memberPageOf(member) {
    const declaration = declarationOf(member);

    return this.isMemberPage(declaration) ? declaration : undefined;
  }

  /**
   * A link from a page to a reflection, or to where it is declared when
   * inherited: to its member page, the member page documenting its type, its
   * anchor, or the closest parent with one.
   *
   * @param {import('typedoc').Reflection} from
   * @param {import('typedoc').Reflection} target
   */
  linkTo(from, target) {
    let to = declarationOf(target);
    const inlined = this.inlinedLink(from, to);

    if (inlined) {
      return inlined;
    }

    while (to && !this.hasUrl(to)) {
      to = to.parent;
    }

    if (!to) {
      return undefined;
    }

    return this.relativeUrl(from, to) || basename(this.getFullUrl(to));
  }

  /**
   * A link to a type documented on a member's page, or into it: to that page.
   *
   * @param {import('typedoc').Reflection} from
   * @param {import('typedoc').Reflection} target
   */
  inlinedLink(from, target) {
    for (let owner = target; owner; owner = owner.parent) {
      const member = this.inlined.get(owner);

      if (member) {
        const page =
          this.relativeUrl(from, member) || basename(this.getFullUrl(member));

        return owner === target ? page : `${page}#${this.createAnchor(target)}`;
      }
    }

    return undefined;
  }
}
