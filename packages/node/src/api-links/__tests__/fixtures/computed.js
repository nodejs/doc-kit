'use strict';

class Class {
  method() {};
  [Symbol.iterator]() {};
  #secret() {};
}

Class.prototype[Symbol.dispose] = function() {}

module.exports = {
  Class
};
