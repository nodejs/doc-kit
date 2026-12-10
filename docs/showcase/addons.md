# C++ addons

<!--introduced_in=v1.0.0-->

<!--type=misc-->

A kitten's purr is synthesized in C++. These examples build a native addon
that purrs.

## Hello world

The addon exports one function, `purr()`, which returns a string:

```cpp
// purr.cc
#include <node.h>

namespace kittens {

using v8::FunctionCallbackInfo;
using v8::Isolate;
using v8::Local;
using v8::Object;
using v8::String;
using v8::Value;

void Purr(const FunctionCallbackInfo<Value>& args) {
  Isolate* isolate = args.GetIsolate();
  args.GetReturnValue().Set(
      String::NewFromUtf8(isolate, "purr").ToLocalChecked());
}

void Initialize(Local<Object> exports) {
  NODE_SET_METHOD(exports, "purr", Purr);
}

NODE_MODULE(NODE_GYP_MODULE_NAME, Initialize)

}  // namespace kittens
```

Build it with a `binding.gyp` next to the source:

```json displayName="binding.gyp"
{
  "targets": [
    {
      "target_name": "addon",
      "sources": ["purr.cc"]
    }
  ]
}
```

Then load it from JavaScript:

```js
// test.js
const addon = require('./build/Release/addon');

console.log(addon.purr());
// Prints: 'purr'
```

## Function arguments

This one takes a number of seconds and purrs once for each:

```cpp
// purr.cc
#include <node.h>
#include <string>

namespace kittens {

using v8::Exception;
using v8::FunctionCallbackInfo;
using v8::Isolate;
using v8::Local;
using v8::Object;
using v8::String;
using v8::Value;

void Purr(const FunctionCallbackInfo<Value>& args) {
  Isolate* isolate = args.GetIsolate();

  if (args.Length() < 1 || !args[0]->IsNumber()) {
    isolate->ThrowException(Exception::TypeError(
        String::NewFromUtf8(isolate, "Expected seconds").ToLocalChecked()));
    return;
  }

  int seconds = args[0].As<v8::Number>()->Value();
  std::string purr;

  for (int i = 0; i < seconds; i++) {
    purr += i == 0 ? "purr" : " purr";
  }

  args.GetReturnValue().Set(
      String::NewFromUtf8(isolate, purr.c_str()).ToLocalChecked());
}

void Initialize(Local<Object> exports) {
  NODE_SET_METHOD(exports, "purr", Purr);
}

NODE_MODULE(NODE_GYP_MODULE_NAME, Initialize)

}  // namespace kittens
```

```js
// test.js
const assert = require('node:assert');
const addon = require('./build/Release/addon');

assert.strictEqual(addon.purr(3), 'purr purr purr');
assert.throws(() => addon.purr('loud'), TypeError);
```

> [!NOTE]
> An addon is compiled for one version of Node.js. Rebuild it with
> `node-gyp rebuild` after upgrading.
