/** A node of a list, whose `next` is a node again. */
export interface ListNode {
  /** What the node holds. */
  value: string;
  /** The node after this one. */
  next?: ListNode;
}

/** One half of a pair of types using each other. */
export interface Left {
  /** The other half. */
  right: Right;
  /** A member of its own. */
  size: number;
}

/** The other half. */
export interface Right {
  /** The first half. */
  left: Left;
  /** A member of its own. */
  weight: number;
}
