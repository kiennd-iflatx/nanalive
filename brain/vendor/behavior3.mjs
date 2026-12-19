// behavior3 3.0.0 (github.com/codetypess/behavior3-ts, MIT, see behavior3.LICENSE), decorators lowered by esbuild for Node.
// Built by brain/scripts/vendor-behavior3.js; do not edit by hand.
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __knownSymbol = (name, symbol) => (symbol = Symbol[name]) ? symbol : /* @__PURE__ */ Symbol.for("Symbol." + name);
var __typeError = (msg) => {
  throw TypeError(msg);
};
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
var __decoratorStart = (base) => [, , , __create(base?.[__knownSymbol("metadata")] ?? null)];
var __decoratorStrings = ["class", "method", "getter", "setter", "accessor", "field", "value", "get", "set"];
var __expectFn = (fn) => fn !== void 0 && typeof fn !== "function" ? __typeError("Function expected") : fn;
var __decoratorContext = (kind, name, done, metadata, fns) => ({ kind: __decoratorStrings[kind], name, metadata, addInitializer: (fn) => done._ ? __typeError("Already initialized") : fns.push(__expectFn(fn || null)) });
var __decoratorMetadata = (array, target) => __defNormalProp(target, __knownSymbol("metadata"), array[3]);
var __runInitializers = (array, flags, self, value) => {
  for (var i = 0, fns = array[flags >> 1], n = fns && fns.length; i < n; i++) flags & 1 ? fns[i].call(self) : value = fns[i].call(self, value);
  return value;
};
var __decorateElement = (array, flags, name, decorators, target, extra) => {
  var fn, it, done, ctx, access, k = flags & 7, s = !!(flags & 8), p = !!(flags & 16);
  var j = k > 3 ? array.length + 1 : k ? s ? 1 : 2 : 0, key = __decoratorStrings[k + 5];
  var initializers = k > 3 && (array[j - 1] = []), extraInitializers = array[j] || (array[j] = []);
  var desc = k && (!p && !s && (target = target.prototype), k < 5 && (k > 3 || !p) && __getOwnPropDesc(k < 4 ? target : { get [name]() {
    return __privateGet(this, extra);
  }, set [name](x) {
    return __privateSet(this, extra, x);
  } }, name));
  k ? p && k < 4 && __name(extra, (k > 2 ? "set " : k > 1 ? "get " : "") + name) : __name(target, name);
  for (var i = decorators.length - 1; i >= 0; i--) {
    ctx = __decoratorContext(k, name, done = {}, array[3], extraInitializers);
    if (k) {
      ctx.static = s, ctx.private = p, access = ctx.access = { has: p ? (x) => __privateIn(target, x) : (x) => name in x };
      if (k ^ 3) access.get = p ? (x) => (k ^ 1 ? __privateGet : __privateMethod)(x, target, k ^ 4 ? extra : desc.get) : (x) => x[name];
      if (k > 2) access.set = p ? (x, y) => __privateSet(x, target, y, k ^ 4 ? extra : desc.set) : (x, y) => x[name] = y;
    }
    it = (0, decorators[i])(k ? k < 4 ? p ? extra : desc[key] : k > 4 ? void 0 : { get: desc.get, set: desc.set } : target, ctx), done._ = 1;
    if (k ^ 4 || it === void 0) __expectFn(it) && (k > 4 ? initializers.unshift(it) : k ? p ? extra = it : desc[key] = it : target = it);
    else if (typeof it !== "object" || it === null) __typeError("Object expected");
    else __expectFn(fn = it.get) && (desc.get = fn), __expectFn(fn = it.set) && (desc.set = fn), __expectFn(fn = it.init) && initializers.unshift(fn);
  }
  return k || __decoratorMetadata(array, target), desc && __defProp(target, name, desc), p ? k ^ 4 ? extra : desc : target;
};
var __accessCheck = (obj, member, msg) => member.has(obj) || __typeError("Cannot " + msg);
var __privateIn = (member, obj) => Object(obj) !== obj ? __typeError('Cannot use the "in" operator on this value') : member.has(obj);
var __privateGet = (obj, member, getter) => (__accessCheck(obj, member, "read from private field"), getter ? getter.call(obj) : member.get(obj));
var __privateSet = (obj, member, value, setter) => (__accessCheck(obj, member, "write to private field"), setter ? setter.call(obj, value) : member.set(obj, value), value);
var __privateMethod = (obj, member, method) => (__accessCheck(obj, member, "access private method"), method);
var _Calculate_decorators, _init, _a, _Concat_decorators, _init2, _b, _GetField_decorators, _init3, _c, _Index_decorators, _init4, _d, _JustFailure_decorators, _init5, _e, _JustSuccess_decorators, _init6, _f, _Let_decorators, _init7, _g, _Log_decorators, _init8, _h, _MathNode_decorators, _init9, _i, _Now_decorators, _init10, _j, _Push_decorators, _init11, _k, _RandomIndex_decorators, _init12, _l, _RunTree_decorators, _init13, _m, _SetField_decorators, _init14, _n, _Wait_decorators, _init15, _o, _WaitForEvent_decorators, _init16, _p, _IfElse_decorators, _init17, _q, _Parallel_decorators, _init18, _r, _Race_decorators, _init19, _s, _Selector_decorators, _init20, _t, _Sequence_decorators, _init21, _u, _Switch_decorators, _init22, _v, _Case_decorators, _init23, _w, _Check_decorators, _init24, _x, _Includes_decorators, _init25, _y, _IsNull_decorators, _init26, _z, _NotNull_decorators, _init27, _A, _AlwaysFailure_decorators, _init28, _B, _AlwaysRunning_decorators, _init29, _C, _AlwaysSuccess_decorators, _init30, _D, _Assert_decorators, _init31, _E, _Delay_decorators, _init32, _F, _ErrorToFailure_decorators, _init33, _G, _Filter_decorators, _init34, _H, _Foreach_decorators, _init35, _I, _Invert_decorators, _init36, _J, _Listen_decorators, _init37, _K, _Once_decorators, _init38, _L, _Repeat_decorators, _init39, _M, _RetryUntilFailure_decorators, _init40, _N, _RetryUntilSuccess_decorators, _init41, _O, _Scope_decorators, _init42, _P, _Timeout_decorators, _init43, _Q;
const PREFIX_PRIVATE = "__PRIVATE_VAR";
const PREFIX_TEMP = "__TEMP_VAR";
const hasOwn = Object.prototype.hasOwnProperty;
class Blackboard {
  /** `undefined`: an overlay not written yet. */
  _values;
  _tree;
  _parent;
  _root;
  constructor(tree, parent) {
    this._tree = tree;
    this._parent = parent;
    this._root = parent ? parent._root : this;
    this._values = parent ? void 0 : {};
  }
  /** The values of the scope, the outer values are reachable through the prototype chain. */
  get values() {
    return this._values ?? this._parent.values;
  }
  /** The outer scope, `undefined` for the root blackboard. */
  get parent() {
    return this._parent;
  }
  eval(code) {
    return this._tree.context.compileCode(code)(this.values);
  }
  get(k) {
    if (!k) {
      return void 0;
    } else if (this._parent && Blackboard._isInternalVar(k)) {
      return this._root._values[k];
    } else {
      return (this._values ?? this._parent.values)[k];
    }
  }
  /**
   * Sets the variable of the scope, `undefined` or `null` deletes it. In an overlay, the
   * variable is set to `undefined` instead to shadow the outer one.
   */
  set(k, v) {
    if (!k) {
      return;
    } else if (this._parent) {
      if (Blackboard._isInternalVar(k)) {
        this._root.set(k, v);
      } else {
        (this._values ?? this._ownValues())[k] = v ?? void 0;
      }
    } else if (v === void 0 || v === null) {
      delete this._values[k];
    } else {
      this._values[k] = v;
    }
  }
  /** Whether the variable is set in this scope rather than an outer one. */
  hasOwn(k) {
    return !!this._values && hasOwn.call(this._values, k);
  }
  /**
   * Removes the variable from this scope: an overlay reads the outer variable again, unlike
   * `set(k, undefined)` which shadows it. In the root blackboard it is the same as deleting.
   */
  unset(k) {
    if (this._values) {
      delete this._values[k];
    }
  }
  /** Creates an overlay of this scope. */
  fork() {
    return new Blackboard(this._tree, this);
  }
  /** Clears the variables of the scope in place, the overlays forked from it stay valid. */
  clear() {
    const values = this._values;
    if (values) {
      for (const k of Object.keys(values)) {
        delete values[k];
      }
    }
  }
  /**
   * Creates the values of the overlay on the first write. The outer overlay creates its values
   * first, so the prototype chain sees the later writes of every outer scope.
   */
  _ownValues() {
    const parent = this._parent;
    return this._values = Object.create(parent._values ?? parent._ownValues());
  }
  static makePrivateVar(node, k) {
    if (typeof node === "string") {
      return `${PREFIX_PRIVATE}_${node}`;
    } else {
      return `${PREFIX_PRIVATE}_NODE#${node.id}_${k}`;
    }
  }
  static isPrivateVar(k) {
    return k.startsWith(PREFIX_PRIVATE);
  }
  static makeTempVar(node, k) {
    return `${PREFIX_TEMP}_NODE#${node.id}_${k}`;
  }
  static isTempVar(k) {
    return k.startsWith(PREFIX_TEMP);
  }
  static _isInternalVar(k) {
    return k.charCodeAt(0) === 95 && (k.startsWith(PREFIX_PRIVATE) || k.startsWith(PREFIX_TEMP));
  }
}
var TokenType;
(function(TokenType2) {
  TokenType2[TokenType2["NUMBER"] = 0] = "NUMBER";
  TokenType2[TokenType2["STRING"] = 1] = "STRING";
  TokenType2[TokenType2["BOOLEAN"] = 2] = "BOOLEAN";
  TokenType2[TokenType2["NEGATION"] = 3] = "NEGATION";
  TokenType2[TokenType2["POSITIVE"] = 4] = "POSITIVE";
  TokenType2[TokenType2["DOT"] = 5] = "DOT";
  TokenType2[TokenType2["NOT"] = 6] = "NOT";
  TokenType2[TokenType2["BNOT"] = 7] = "BNOT";
  TokenType2[TokenType2["GT"] = 8] = "GT";
  TokenType2[TokenType2["GE"] = 9] = "GE";
  TokenType2[TokenType2["EQ"] = 10] = "EQ";
  TokenType2[TokenType2["NEQ"] = 11] = "NEQ";
  TokenType2[TokenType2["LT"] = 12] = "LT";
  TokenType2[TokenType2["LE"] = 13] = "LE";
  TokenType2[TokenType2["ADD"] = 14] = "ADD";
  TokenType2[TokenType2["SUB"] = 15] = "SUB";
  TokenType2[TokenType2["MUL"] = 16] = "MUL";
  TokenType2[TokenType2["DIV"] = 17] = "DIV";
  TokenType2[TokenType2["MOD"] = 18] = "MOD";
  TokenType2[TokenType2["QUESTION"] = 19] = "QUESTION";
  TokenType2[TokenType2["COLON"] = 20] = "COLON";
  TokenType2[TokenType2["AND"] = 21] = "AND";
  TokenType2[TokenType2["OR"] = 22] = "OR";
  TokenType2[TokenType2["BAND"] = 23] = "BAND";
  TokenType2[TokenType2["BOR"] = 24] = "BOR";
  TokenType2[TokenType2["BXOR"] = 25] = "BXOR";
  TokenType2[TokenType2["SHL"] = 26] = "SHL";
  TokenType2[TokenType2["SHR"] = 27] = "SHR";
  TokenType2[TokenType2["SHRU"] = 28] = "SHRU";
  TokenType2[TokenType2["SQUARE_BRACKET"] = 29] = "SQUARE_BRACKET";
  TokenType2[TokenType2["PARENTHESIS"] = 30] = "PARENTHESIS";
})(TokenType || (TokenType = {}));
class Value {
  value;
  constructor(value) {
    this.value = value;
  }
}
const OP_REGEX = /^(<<|>>>|>>|>=|<=|==|!=|>|<|&&|&|\|\||[-+*%!~?/:.|^()[\]])/;
const NUMBER_REGEX = /^(\d+\.\d+|\d+)/;
const WORD_REGEX = /^(\w+)/;
class ExpressionEvaluator {
  _postfix;
  _args = null;
  _expr;
  constructor(expression) {
    this._expr = expression;
    this._postfix = this._convertToPostfix(this._parse(this._expr));
  }
  _parse(expr) {
    const tokens = [];
    while (expr.length) {
      const char = expr[0];
      let token = null;
      if (char === "'" || char === '"') {
        const quote = char;
        let end = 1;
        while (end < expr.length && expr[end] !== quote) {
          end++;
        }
        if (end >= expr.length) {
          throw new Error(`invalid expression: '${expr}' in '${this._expr}'`);
        }
        const literal = expr.slice(0, end + 1);
        tokens.push(literal);
        expr = expr.slice(end + 1).replace(/^\s+/, "");
        continue;
      }
      if (/^\d/.test(char)) {
        token = expr.match(NUMBER_REGEX);
      } else if (/^\w/.test(char)) {
        token = expr.match(WORD_REGEX);
      } else if (/^[-+*%/()<>=?&|:^.!~[\]]/.test(char)) {
        token = expr.match(OP_REGEX);
      }
      if (!token) {
        throw new Error(`invalid expression: '${expr}' in '${this._expr}'`);
      }
      tokens.push(token[1]);
      expr = expr.slice(token[1].length).replace(/^\s+/, "");
    }
    return tokens;
  }
  evaluate(args) {
    const stack = [];
    this._args = args;
    for (const token of this._postfix) {
      const type = token.type;
      if (type === TokenType.NUMBER || type === TokenType.BOOLEAN || type === TokenType.STRING) {
        stack.push(token.value);
      } else if (type === TokenType.QUESTION) {
        const falseValue = stack.pop();
        const trueValue = stack.pop();
        const condition = stack.pop();
        stack.push(this._toValue(condition, false) ? trueValue : falseValue);
      } else if (type === TokenType.POSITIVE) {
        stack.push(this._toValue(stack.pop(), false));
      } else if (type === TokenType.NEGATION) {
        stack.push(-this._toValue(stack.pop(), false));
      } else if (type === TokenType.NOT) {
        stack.push(!this._toValue(stack.pop(), false));
      } else if (type === TokenType.BNOT) {
        stack.push(~this._toValue(stack.pop(), false));
      } else {
        const b = stack.pop();
        const a = stack.pop();
        switch (type) {
          case TokenType.DOT: {
            const obj = this._toObject(a);
            stack.push(new Value(obj[b]));
            break;
          }
          case TokenType.SQUARE_BRACKET: {
            const obj = this._toObject(a);
            const index = this._toValue(b, false);
            stack.push(new Value(obj[index]));
            break;
          }
          case TokenType.GT:
            stack.push(this._toValue(a) > this._toValue(b));
            break;
          case TokenType.GE:
            stack.push(this._toValue(a) >= this._toValue(b));
            break;
          case TokenType.EQ:
            stack.push(this._toValue(a, false) === this._toValue(b, false));
            break;
          case TokenType.NEQ:
            stack.push(this._toValue(a, false) !== this._toValue(b, false));
            break;
          case TokenType.LT:
            stack.push(this._toValue(a) < this._toValue(b));
            break;
          case TokenType.LE:
            stack.push(this._toValue(a) <= this._toValue(b));
            break;
          case TokenType.ADD:
            stack.push(this._toValue(a) + this._toValue(b));
            break;
          case TokenType.SUB:
            stack.push(this._toValue(a) - this._toValue(b));
            break;
          case TokenType.MUL:
            stack.push(this._toValue(a) * this._toValue(b));
            break;
          case TokenType.DIV:
            stack.push(this._toValue(a) / this._toValue(b));
            break;
          case TokenType.MOD:
            stack.push(this._toValue(a) % this._toValue(b));
            break;
          case TokenType.SHL:
            stack.push(this._toValue(a) << this._toValue(b));
            break;
          case TokenType.SHR:
            stack.push(this._toValue(a) >> this._toValue(b));
            break;
          case TokenType.SHRU:
            stack.push(this._toValue(a) >>> this._toValue(b));
            break;
          case TokenType.BAND:
            stack.push(this._toValue(a) & this._toValue(b));
            break;
          case TokenType.BOR:
            stack.push(this._toValue(a) | this._toValue(b));
            break;
          case TokenType.BXOR:
            stack.push(this._toValue(a) ^ this._toValue(b));
            break;
          case TokenType.AND:
            stack.push(this._toValue(a, false) && this._toValue(b, false));
            break;
          case TokenType.OR:
            stack.push(this._toValue(a, false) || this._toValue(b, false));
            break;
          default:
            throw new Error(`unsupport operator: ${token.value}`);
        }
      }
    }
    const result = this._toValue(stack.pop(), false);
    this._args = null;
    return result;
  }
  _toObject(token) {
    if (token instanceof Value) {
      if (typeof token.value === "object" && token.value) {
        return token.value;
      } else {
        throw new Error(`value '${token.value}' is not a object`);
      }
    } else if (typeof token === "string") {
      const obj = this._args?.[token];
      if (typeof obj === "object") {
        return obj;
      } else {
        throw new Error(`value indexed by '${token}' is not a object`);
      }
    } else {
      return token;
    }
  }
  _toValue(token, isNumber = true) {
    const type = typeof token;
    if (token instanceof Value) {
      if (isNumber && typeof token.value !== "number") {
        throw new Error(`value '${token.value}' is not a number`);
      }
      return token.value;
    } else if (type === "number" || type === "boolean" || token === null) {
      return token;
    } else if (typeof token === "string") {
      const literalMatch = token.match(/^(['"])(.*)\1$/);
      if (literalMatch) {
        const literal = literalMatch[2];
        if (isNumber) {
          throw new Error(`value indexed by '${token}' is not a number`);
        }
        return literal;
      }
      const value = this._args?.[token];
      if (value === void 0) {
        throw new Error(`value indexed by '${token}' is not found`);
      } else if (isNumber && typeof value !== "number") {
        throw new Error(`value indexed by '${token}' is not a number`);
      }
      return value;
    } else {
      throw new Error(`token '${token}' type not support!`);
    }
  }
  _makeToken(symbol, last) {
    if (symbol === "-" || symbol === "+") {
      if (last === void 0 || /^[-+*%<>=!&~^?:(|[]+$/.test(last)) {
        return {
          type: symbol === "-" ? TokenType.NEGATION : TokenType.POSITIVE,
          precedence: 15,
          value: `${symbol}N`
        };
      }
    }
    if (symbol.startsWith("'") && symbol.endsWith("'") || symbol.startsWith('"') && symbol.endsWith('"')) {
      return { type: TokenType.STRING, precedence: 0, value: symbol };
    }
    if (NUMBER_REGEX.test(symbol)) {
      return { type: TokenType.NUMBER, precedence: 0, value: parseFloat(symbol) };
    }
    if (symbol === "true" || symbol === "false") {
      return { type: TokenType.BOOLEAN, precedence: 0, value: symbol === "true" };
    }
    if (WORD_REGEX.test(symbol)) {
      return { type: TokenType.STRING, precedence: 0, value: symbol };
    }
    if (symbol === ".") {
      return { type: TokenType.DOT, precedence: 18, value: symbol };
    }
    if (symbol === "(" || symbol === ")") {
      return { type: TokenType.PARENTHESIS, precedence: 0, value: symbol };
    }
    if (symbol === "[" || symbol === "]") {
      return { type: TokenType.SQUARE_BRACKET, precedence: 18, value: symbol };
    }
    if (symbol === "!") {
      return { type: TokenType.NOT, precedence: 15, value: symbol };
    }
    if (symbol === "~") {
      return { type: TokenType.BNOT, precedence: 15, value: symbol };
    }
    if (symbol === "%") {
      return { type: TokenType.MOD, precedence: 13, value: symbol };
    }
    if (symbol === "*") {
      return { type: TokenType.MUL, precedence: 13, value: symbol };
    }
    if (symbol === "/") {
      return { type: TokenType.DIV, precedence: 13, value: symbol };
    }
    if (symbol === "+") {
      return { type: TokenType.ADD, precedence: 12, value: symbol };
    }
    if (symbol === "-") {
      return { type: TokenType.SUB, precedence: 12, value: symbol };
    }
    if (symbol === "<<") {
      return { type: TokenType.SHL, precedence: 11, value: symbol };
    }
    if (symbol === ">>") {
      return { type: TokenType.SHR, precedence: 11, value: symbol };
    }
    if (symbol === ">>>") {
      return { type: TokenType.SHRU, precedence: 11, value: symbol };
    }
    if (symbol === ">") {
      return { type: TokenType.GT, precedence: 10, value: symbol };
    }
    if (symbol === ">=") {
      return { type: TokenType.GE, precedence: 10, value: symbol };
    }
    if (symbol === "<") {
      return { type: TokenType.LT, precedence: 10, value: symbol };
    }
    if (symbol === "<=") {
      return { type: TokenType.LE, precedence: 10, value: symbol };
    }
    if (symbol === "==") {
      return { type: TokenType.EQ, precedence: 9, value: symbol };
    }
    if (symbol === "!=") {
      return { type: TokenType.NEQ, precedence: 9, value: symbol };
    }
    if (symbol === "&") {
      return { type: TokenType.BAND, precedence: 8, value: symbol };
    }
    if (symbol === "^") {
      return { type: TokenType.BXOR, precedence: 7, value: symbol };
    }
    if (symbol === "|") {
      return { type: TokenType.BOR, precedence: 6, value: symbol };
    }
    if (symbol === "&&") {
      return { type: TokenType.AND, precedence: 5, value: symbol };
    }
    if (symbol === "||") {
      return { type: TokenType.OR, precedence: 4, value: symbol };
    }
    if (symbol === ":") {
      return { type: TokenType.COLON, precedence: 2, value: symbol };
    }
    if (symbol === "?") {
      return { type: TokenType.QUESTION, precedence: 2 - 0.1, value: symbol };
    }
    throw new Error(`unsupport token: ${symbol}`);
  }
  _convertToPostfix(infix) {
    const output = [];
    const operators = [];
    const top = () => operators[operators.length - 1];
    const isOpen = (token) => token.value === "(" || token.value === "[";
    const isUnary = (token) => token.type === TokenType.NEGATION || token.type === TokenType.POSITIVE || token.type === TokenType.NOT || token.type === TokenType.BNOT;
    const popUntilOpen = () => {
      while (operators.length && !isOpen(top())) {
        const op = operators.pop();
        if (op.value === "?") {
          throw new Error("missing ':' for '?'");
        }
        output.push(op);
      }
    };
    for (let i = 0; i < infix.length; i++) {
      const token = this._makeToken(infix[i], infix[i - 1]);
      if (token.type === TokenType.NUMBER || token.type === TokenType.BOOLEAN || token.type === TokenType.STRING) {
        output.push(token);
      } else if (token.value === "(" || isUnary(token)) {
        operators.push(token);
      } else if (token.value === "[") {
        while (top()?.type === TokenType.DOT) {
          output.push(operators.pop());
        }
        operators.push(token);
      } else if (token.value === ")" || token.value === "]") {
        popUntilOpen();
        const open = operators.pop();
        if (open?.value !== (token.value === ")" ? "(" : "[")) {
          throw new Error(`unmatched parentheses: '${token.value}'`);
        }
        if (token.value === "]") {
          output.push(open);
        }
      } else if (token.type === TokenType.COLON) {
        while (operators.length && top().value !== "?" && !isOpen(top())) {
          output.push(operators.pop());
        }
        if (top()?.value !== "?") {
          throw new Error("unexpected ':'");
        }
        operators.pop();
        operators.push({ type: TokenType.QUESTION, precedence: 1.9, value: "?:" });
      } else {
        while (operators.length && !isOpen(top()) && (token.precedence < top().precedence || token.precedence === top().precedence && token.type !== TokenType.QUESTION)) {
          output.push(operators.pop());
        }
        operators.push(token);
      }
    }
    popUntilOpen();
    if (operators.length) {
      throw new Error(`unmatched parentheses: '${top().value}'`);
    }
    return output;
  }
  /**
   * Performs a dry run of the expression evaluation to check if it is syntactically valid.
   * Does not actually evaluate values, just verifies operator/operand counts and structure.
   * @returns true if expression is valid, false if invalid
   */
  dryRun() {
    const stack = [];
    try {
      for (const token of this._postfix) {
        const type = token.type;
        if (type === TokenType.NUMBER || type === TokenType.BOOLEAN || type === TokenType.STRING) {
          stack.push(token);
        } else if (type === TokenType.QUESTION) {
          if (stack.length < 3) {
            console.error(`not enough operands for ternary operator: ${token.value}`);
            return false;
          }
          stack.pop();
          stack.pop();
        } else if (type === TokenType.POSITIVE || type === TokenType.NEGATION || type === TokenType.NOT || type === TokenType.BNOT) {
          if (stack.length < 1) {
            console.error(`not enough operands for unary operator: ${token.value}`);
            return false;
          }
        } else {
          if (stack.length < 2) {
            console.error(`not enough operands for binary operator: ${token.value}`);
            return false;
          }
          const b = stack.pop();
          const a = stack.pop();
          stack.push(a);
          if (type === TokenType.DOT) {
            if (a.type !== TokenType.STRING || b.type !== TokenType.STRING) {
              console.error(`invalid operands for dot operator: ${a.value} and ${b.value}`);
              return false;
            }
          }
        }
      }
      if (stack.length !== 1) {
        console.error(`invalid number of operands remaining: ${stack.map((t) => t.value).join(", ")}`);
      }
      return stack.length === 1;
    } catch {
      return false;
    }
  }
}
const ERROR = /* @__PURE__ */ Symbol("error");
const SKIP = /* @__PURE__ */ Symbol("skip");
const ABORT_MODES = ["none", "self", "lower", "both"];
let creating;
const frames = [];
let sp = 0;
const deepFreeze = (value) => {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
};
class Node {
  /** The config of the node, shared by all the trees and deep frozen, see `_ownArg`. */
  args = {};
  /** The index of the node in the tree, used to store the state of the node. */
  index;
  _context;
  _parent = null;
  _children = [];
  _cfg;
  _treeName;
  /** The json of the object args, parsed again by `_ownArg`. */
  _argJson;
  _conditions = [];
  _selfConditions = [];
  _preemptors;
  constructor(context, cfg) {
    this._context = context;
    this._cfg = cfg;
    if (!creating) {
      throw new Error(`behavior3: node '${cfg.name}' is created outside of a tree`);
    }
    this._treeName = creating.tree.name;
    this.index = creating.index++;
    const descriptor = context.nodeDefs[cfg.name];
    Object.keys(cfg.args).forEach((k) => {
      const value = cfg.args[k];
      if (value && typeof value === "object") {
        const json = JSON.stringify(value);
        this._argJson = this._argJson ?? {};
        this._argJson[k] = json;
        this.args[k] = deepFreeze(JSON.parse(json));
      } else {
        this.args[k] = value;
      }
    });
    for (const conditionCfg of cfg.conditions ?? []) {
      if (!conditionCfg.root || conditionCfg.root.disabled) {
        continue;
      }
      const abort = conditionCfg.abort ?? "none";
      if (!ABORT_MODES.includes(abort)) {
        this.throw(`invalid abort mode '${abort}'`);
      }
      const condition = { abort, root: Node.create(context, conditionCfg.root) };
      Node._checkConditionTree(context, condition.root);
      this._conditions.push(condition);
      if (abort === "self" || abort === "both") {
        this._selfConditions.push(condition);
      }
    }
    for (const childCfg of cfg.children) {
      if (!childCfg.disabled) {
        const child = Node.create(context, childCfg);
        child._parent = this;
        this._children.push(child);
      }
    }
    if (descriptor?.preemptive) {
      this._preemptors = [];
      this._children.forEach((child, i) => child.abortsLower && this._preemptors.push(i));
    }
  }
  get cfg() {
    return this._cfg;
  }
  /** `tree->name#id`, the prefix of the messages of the node. */
  get _location() {
    return `${this._treeName}->${this.name}#${this.id}`;
  }
  get id() {
    return this.cfg.id;
  }
  get name() {
    return this.cfg.name;
  }
  get parent() {
    return this._parent;
  }
  get children() {
    return this._children;
  }
  get conditions() {
    return this._conditions;
  }
  /** Whether the node has `lower` or `both` conditions. */
  get abortsLower() {
    return this._conditions.some((c) => c.abort === "lower" || c.abort === "both");
  }
  /** Whether the node has `self` or `both` conditions. */
  get abortsSelf() {
    return this._selfConditions.length > 0;
  }
  /**
   * @private Whether the node is a `Scope`: its children run in its overlay, and as the root of
   * a condition tree it replaces the implicit scope of the condition.
   */
  get __isScope() {
    return false;
  }
  /**
   * Evaluates all conditions, used when entering the node and when checking preemption.
   */
  evalConditions(tree) {
    for (const condition of this._conditions) {
      if (!Node._evalCondition(tree, condition.root)) {
        return false;
      }
    }
    return true;
  }
  /**
   * Evaluates `self` and `both` conditions, used when the node is running.
   */
  evalSelfConditions(tree) {
    for (const condition of this._selfConditions) {
      if (!Node._evalCondition(tree, condition.root)) {
        return false;
      }
    }
    return true;
  }
  /**
   * Ticks the node.
   *
   * Only called by the parent node or the framework, use `tree.tick()` outside. An exception
   * thrown here is unwound by `tree.tick()` or the callback, a direct call just gets `failure`.
   *
   * @param tree The behavior tree instance
   * @param conditionsChecked Skips the entry check, used by the preemptive parent which has
   * just evaluated the conditions of the node.
   */
  tick(tree, conditionsChecked = false) {
    const base = sp;
    const frame = frames[base] ?? (frames[base] = { input: [], output: [] });
    sp = base + 1;
    const status = this._tick(tree, conditionsChecked, frame);
    sp = base;
    return status;
  }
  _tick(tree, conditionsChecked, frame) {
    const { blackboard } = tree;
    const cfg = this._cfg;
    const { input, output } = frame;
    if (tree.__stopScope.stopped) {
      return "running";
    } else if (tree.debug) {
      tree.__markTicked(this);
    }
    if (this._conditions.length > 0) {
      let passed;
      if (tree.isRunning(this)) {
        passed = this.evalSelfConditions(tree);
        if (!passed && !tree.__stopScope.stopped) {
          this.abort(tree);
        }
      } else {
        passed = conditionsChecked || this.evalConditions(tree);
      }
      if (tree.__stopScope.stopped) {
        return "running";
      } else if (!passed) {
        if (cfg.debug || tree.debug) {
          this._debugStatus(tree, "failure", " (conditions)");
        }
        return "failure";
      }
    }
    const inputKeys = cfg.input;
    input.length = inputKeys.length;
    for (let i = 0; i < inputKeys.length; i++) {
      input[i] = blackboard.get(inputKeys[i]);
    }
    output.length = 0;
    tree.__runningNode = this;
    let status = "failure";
    try {
      status = this.onTick(tree, input, output);
    } catch (e) {
      const error = e instanceof Error ? e : new Error(String(e));
      const msg = error.stack ?? error.message;
      if (error.message.startsWith(`${this._location}: `)) {
        console.error(msg);
      } else {
        this.error(msg);
      }
      tree.__exception(this, error);
    }
    if (tree.__stopScope.stopped) {
      return "running";
    } else if (status !== "running") {
      if (status !== "error") {
        const outputKeys = cfg.output;
        for (let i = 0; i < outputKeys.length; i++) {
          const value = output[i];
          if (value !== SKIP) {
            blackboard.set(outputKeys[i], value);
          }
        }
      }
      const children = this._children;
      for (let i = 0; i < children.length; i++) {
        children[i].abort(tree);
      }
      tree.__clearState(this);
    } else if (!tree.isRunning(this)) {
      tree.__markRunning(this);
    }
    if (cfg.debug || tree.debug) {
      this._debugStatus(tree, status);
    }
    return status;
  }
  /**
   * Aborts the node if it is running: aborts the running descendants first,
   * then calls `onAbort`, and clears the state of the node.
   */
  abort(tree) {
    if (!tree.isRunning(this)) {
      return;
    }
    const scope = this.__isScope ? tree.getState(this) : void 0;
    const outer = scope ? tree.__swapScope(scope) : void 0;
    try {
      for (const child of this._children) {
        child.abort(tree);
      }
    } finally {
      if (outer) {
        tree.__swapScope(outer);
      }
    }
    try {
      this.onAbort(tree);
    } catch (e) {
      if (e instanceof Error) {
        this.error(`${e.message}
 ${e.stack}`);
      } else {
        console.error(e);
      }
    }
    tree.__clearState(this);
    if (this.cfg.debug || tree.debug) {
      this._debugStatus(tree, "aborted");
    }
  }
  assert(condition, msg) {
    if (!condition) {
      this.throw(msg);
    }
  }
  /**
   * throw an error
   */
  throw(msg) {
    throw new Error(`${this._location}: ${msg}`);
  }
  /**
   * use console.error to print error message
   */
  error(msg) {
    console.error(`${this._location}: ${msg}`);
  }
  /**
   * use console.warn to print warning message
   */
  warn(msg) {
    console.warn(`${this._location}: ${msg}`);
  }
  /**
   * use console.debug to print debug message
   */
  debug(msg) {
    console.debug(`${this._location}: ${msg}`);
  }
  /**
   * use console.info to print info message
   */
  info(msg) {
    console.info(`${this._location}: ${msg}`);
  }
  /**
   * use console.log to print log message
   */
  log(msg) {
    console.log(`${this._location}: ${msg}`);
  }
  _checkOneof(input, inputIndex, argValue, defaultValue) {
    const inputValue = input[inputIndex];
    const inputName = this.cfg.input[inputIndex];
    let value;
    if (inputName) {
      if (inputValue === void 0) {
        this.warn(`missing input '${inputName}'`);
        if (defaultValue === void 0) {
          return ERROR;
        }
      }
      value = inputValue;
    } else {
      value = argValue;
    }
    return value ?? defaultValue;
  }
  /**
   * A fresh mutable copy of the arg, to hand it out (to the blackboard, to an object of the
   * host) or to change it: the args are deep frozen and shared by all the trees. A primitive
   * is returned as is, `undefined` if the arg is not configured.
   */
  _ownArg(name) {
    const json = this._argJson?.[name];
    return json !== void 0 ? JSON.parse(json) : this.args[name];
  }
  /**
   * Checks whether a child above the running child can preempt it, only available
   * for the node declared `preemptive` in its descriptor.
   *
   * Checks the children with `lower`/`both` conditions from top to bottom, evaluating all
   * of their conditions, the first one passed wins.
   *
   * @param tree The behavior tree instance
   * @param running The index of the running child
   * @returns The index of the child to run, `running` if no child preempts it
   */
  _checkPreempt(tree, running) {
    const preemptors = this._preemptors;
    if (preemptors) {
      for (const i of preemptors) {
        if (i >= running) {
          break;
        }
        if (this._children[i].evalConditions(tree)) {
          return i;
        }
      }
    }
    return running;
  }
  _debugStatus(tree, status, extra = "") {
    const { cfg } = this;
    const { blackboard } = tree;
    let varStr = "";
    for (const k in blackboard.values) {
      if (!(Blackboard.isTempVar(k) || Blackboard.isPrivateVar(k))) {
        varStr += `${k}:${blackboard.values[k]}, `;
      }
    }
    let depth = 0;
    if (tree.debug) {
      for (let node = this._parent; node; node = node._parent) {
        depth++;
      }
    }
    const indent = " ".repeat(depth);
    console.info(`[DEBUG] behavior3 -> ${indent}${this.name}: tree:${this._treeName} tree_id:${tree.id}, node:${this.id}, status:${status}${extra}, values:{${varStr}} args:${JSON.stringify(cfg.args)}`);
  }
  /** @private The depth of the frame stack, saved by an entry and restored when it exits. */
  static get __frameDepth() {
    return sp;
  }
  static set __frameDepth(depth) {
    sp = depth;
  }
  /**
   * A condition is only true or false, `error` (untrustworthy data) is false.
   *
   * The condition tree runs in an implicit scope which is dropped after the evaluation, unless
   * its root is a `Scope`: the `Scope` replaces it and exports its output when it succeeds.
   */
  static _evalCondition(tree, root) {
    let status;
    if (root.__isScope) {
      status = Node._tickCondition(tree, root);
    } else {
      const outer = tree.__swapScope(tree.blackboard.fork());
      try {
        status = Node._tickCondition(tree, root);
      } finally {
        tree.__swapScope(outer);
      }
    }
    return !tree.__stopScope.stopped && status === "success";
  }
  /**
   * Ticks the condition tree, a running condition tree is aborted in its scope. When interrupted,
   * the running nodes are aborted now: the implicit scope is dropped after the evaluation, the
   * interrupt would abort them in the outer scope.
   */
  static _tickCondition(tree, root) {
    const status = root.tick(tree);
    if (tree.__stopScope.stopped) {
      tree.__abortAll(root);
    } else if (status === "running") {
      root.error(`condition tree must not return 'running'`);
      root.abort(tree);
    }
    return status;
  }
  /**
   * Called when the running node is aborted, cleans up: stops moving, removes listeners and timers, etc.
   * The state of the node is cleared after this call.
   */
  onAbort(tree) {
  }
  /**
   * Called when the tree is cleared, releases what the node keeps for the tree beyond a run,
   * like the subtree instances or the caches in private vars. The running nodes have been
   * aborted before this call, and the blackboard is cleared after it.
   */
  onClear(tree) {
  }
  static get descriptor() {
    throw new Error(`descriptor not found in '${this.name}'`);
  }
  /**
   * Throws if a node of the condition tree is `deferred`. The condition trees of
   * the nodes inside are checked when those nodes are created.
   */
  static _checkConditionTree(context, node) {
    const descriptor = context.nodeDefs[node.name];
    if (descriptor?.deferred) {
      node.throw(`'${node.name}' is deferred, not allowed in a condition tree`);
    }
    for (const child of node._children) {
      Node._checkConditionTree(context, child);
    }
  }
  /**
   * @private Creates the nodes of the tree, they are indexed in pre-order (the node, its
   * conditions, its children), disabled nodes are not created and not indexed.
   */
  static __createRoot(context, treeCfg) {
    const last = creating;
    creating = { tree: treeCfg, index: 0 };
    try {
      return Node.create(context, treeCfg.root);
    } finally {
      creating = last;
    }
  }
  static create(context, cfg) {
    const NodeCls = context.nodeCtors[cfg.name];
    const descriptor = context.nodeDefs[cfg.name];
    if (!NodeCls || !descriptor) {
      const treeName = creating?.tree.name ?? "?";
      throw new Error(`behavior3: node '${treeName}->${cfg.name}' is not registered`);
    }
    const node = new NodeCls(context, cfg);
    if (node.tick !== Node.prototype.tick) {
      throw new Error("don't override 'tick' function");
    }
    if (node.abort !== Node.prototype.abort) {
      throw new Error("don't override 'abort' function, override 'onAbort' instead");
    }
    if (descriptor.children !== void 0 && descriptor.children !== -1 && descriptor.children !== node.children.length) {
      if (descriptor.children === 0) {
        node.warn(`no children is required`);
      } else if (node.children.length < descriptor.children) {
        node.throw(`at least ${descriptor.children} children are required`);
      } else {
        node.warn(`exactly ${descriptor.children} children`);
      }
    }
    if (!descriptor.preemptive) {
      node.children.forEach((child) => {
        if (child.abortsLower) {
          child.warn(`'lower' has no effect: parent '${node.name}' is not preemptive`);
        }
      });
    }
    return node;
  }
}
class PriorityQueue {
  _items = [];
  _compare;
  constructor(compare) {
    this._compare = compare;
  }
  /** The number of items. */
  get size() {
    return this._items.length;
  }
  /** The first item, without removing it. */
  peek() {
    return this._items[0];
  }
  push(item) {
    const items = this._items;
    const compare = this._compare;
    let i = items.push(item) - 1;
    while (i > 0) {
      const parent = i - 1 >> 1;
      if (compare(item, items[parent]) >= 0) {
        break;
      }
      items[i] = items[parent];
      i = parent;
    }
    items[i] = item;
  }
  /** Removes and returns the first item. */
  pop() {
    const items = this._items;
    const top = items[0];
    const last = items.pop();
    if (items.length > 0) {
      this._siftDown(0, last);
    }
    return top;
  }
  /** Keeps the items matching `keep` and removes the others, O(n). */
  retain(keep) {
    const items = this._items;
    let n = 0;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (keep(item)) {
        items[n++] = item;
      }
    }
    items.length = n;
    for (let i = (n >> 1) - 1; i >= 0; i--) {
      this._siftDown(i, items[i]);
    }
  }
  clear() {
    this._items.length = 0;
  }
  _siftDown(i, item) {
    const items = this._items;
    const compare = this._compare;
    const n = items.length;
    for (; ; ) {
      let child = 2 * i + 1;
      if (child >= n) {
        break;
      }
      if (child + 1 < n && compare(items[child + 1], items[child]) < 0) {
        child++;
      }
      if (compare(items[child], item) >= 0) {
        break;
      }
      items[i] = items[child];
      i = child;
    }
    items[i] = item;
  }
}
const nodeClasses = /* @__PURE__ */ new Map();
function registerNode(cls) {
  const descriptor = cls.descriptor;
  if (nodeClasses.has(descriptor.name)) {
    throw new Error(`node ${descriptor.name} already registered`);
  }
  if (descriptor.doc) {
    let doc = descriptor.doc.replace(/^[\r\n]+/, "");
    const leadingSpace = doc.match(/^ */)?.[0];
    if (leadingSpace) {
      doc = doc.substring(leadingSpace.length).replace(new RegExp(`[\r
]${leadingSpace}`, "g"), "\n").replace(/ +$/, "");
    }
    descriptor.doc = doc;
  }
  nodeClasses.set(descriptor.name, {
    ctor: cls,
    descriptor
  });
}
function getNodeDescriptors() {
  return Array.from(nodeClasses.values()).map((v) => v.descriptor);
}
function filterNodeDescriptors(groupTypes) {
  return Array.from(nodeClasses.values()).filter(({ descriptor }) => descriptor.group.some((g) => groupTypes.indexOf(g) >= 0));
}
const isTimer = (sub) => "expired" in sub;
const compareTimers = (a, b) => a.expired - b.expired || a.seq - b.seq;
class Context {
  nodeDefs = {};
  nodeCtors = {};
  trees = {};
  _time = 0;
  _evaluators = {};
  _timers = new PriorityQueue(compareTimers);
  /** The pending timer of a callback, a callback has one timer. */
  _timerOf = /* @__PURE__ */ new Map();
  /** The timers left in the heap after being cancelled, compacted when they are many. */
  _cancelledTimers = 0;
  _timerSeq = 0;
  _listenerSeq = 0;
  _listeners = /* @__PURE__ */ new Map();
  /** The listeners and the pending timers of every tag, `offAll` only visits its own. */
  _subscriptions = /* @__PURE__ */ new Map();
  constructor() {
    filterNodeDescriptors(this.supportGroupTypes).forEach((v) => {
      this.registerNode(v.ctor);
    });
  }
  get time() {
    return this._time;
  }
  get supportGroupTypes() {
    return ["Core"];
  }
  /**
   * Schedules a callback to be executed after a specified delay, same callback will be replaced.
   * The timers expiring at the same time run in the order they are scheduled. A timer scheduled
   * while the timers are running (in a timer callback) runs in the next `update` at the earliest,
   * even with a delay of 0.
   *
   * @param time The delay in seconds before the callback is executed, a negative delay is 0
   * @param callback The function to call after the delay
   * @param tag The tag used to identify which timers to remove
   * @returns A function cancelling this timer only, calling it again or after the timer has
   * run or been replaced does nothing
   */
  delay(time, callback, tag) {
    const old = this._timerOf.get(callback);
    if (old) {
      this._cancelTimer(old);
    }
    const timer = {
      callback,
      tag,
      // not negative: a timer expiring before the ones of this `update` would stop it early
      expired: Math.max(time, 0) + this._time,
      seq: this._timerSeq++,
      done: false
    };
    this._timers.push(timer);
    this._timerOf.set(callback, timer);
    this._index(timer);
    return () => this._cancelTimer(timer);
  }
  update(dt) {
    this._time += dt;
    const limit = this._timerSeq;
    const timers = this._timers;
    for (let timer = timers.peek(); timer; timer = timers.peek()) {
      if (timer.done) {
        timers.pop();
        this._cancelledTimers--;
      } else if (timer.expired <= this._time && timer.seq < limit) {
        timers.pop();
        const callback = timer.callback;
        this._finishTimer(timer);
        callback();
      } else {
        break;
      }
    }
    this._compactTimers();
  }
  on(event, callbackOrTarget, tagOrCallback, tag) {
    let target;
    let callback;
    if (typeof callbackOrTarget === "function") {
      callback = callbackOrTarget;
      tag = tagOrCallback;
      target = this;
    } else {
      target = callbackOrTarget;
      callback = tagOrCallback;
    }
    let listeners = this._listeners.get(event);
    if (!listeners) {
      listeners = /* @__PURE__ */ new Map();
      this._listeners.set(event, listeners);
    }
    let targetListeners = listeners.get(target);
    if (!targetListeners) {
      targetListeners = /* @__PURE__ */ new Map();
      listeners.set(target, targetListeners);
    }
    const old = targetListeners.get(callback);
    if (old) {
      this._unindex(old);
      Context._releaseListener(old);
    }
    const seq = old ? old.seq : this._listenerSeq++;
    const listener = { event, target, callback, tag, seq };
    targetListeners.set(callback, listener);
    this._index(listener);
    return () => this._removeListener(listener);
  }
  /**
   * Dispatches an event to all listeners registered for the specified event.
   * If a target is provided, only listeners registered for that target will be notified.
   * Otherwise, listeners registered for the context(default target) will be notified.
   *
   * The listeners are the ones registered when the dispatch starts: a listener registered by a
   * listener is not called by this dispatch (a removed then registered again one neither), a
   * removed one is not called either, a replaced one is called once.
   * An exception thrown by a listener goes to the caller, the other listeners are skipped.
   *
   * @param event The event name to dispatch
   * @param target Optional target object that the event is associated with
   * @param args Additional arguments to pass to the event listeners
   */
  dispatch(event, target, ...args) {
    const listeners = this._listeners.get(event)?.get(target ?? this);
    if (listeners) {
      const limit = this._listenerSeq;
      listeners.forEach((listener, callback) => {
        if (listener.seq < limit) {
          callback(...args);
        }
      });
    }
  }
  /**
   * @private Dispatches an event of the lifecycle of a tree, like `dispatch`, but an exception
   * thrown by a listener is logged: the other listeners are still called, and the tree goes on
   * (like an exception thrown by `onAbort` or `onClear`).
   *
   * @param path The path of the tree, shown in the log
   */
  __dispatchIsolated(path, event, target, ...args) {
    const listeners = this._listeners.get(event)?.get(target);
    if (listeners) {
      const limit = this._listenerSeq;
      listeners.forEach((listener, callback) => {
        if (listener.seq < limit) {
          try {
            callback(...args);
          } catch (e) {
            const error = e instanceof Error ? e : new Error(String(e));
            console.error(`behavior3: a listener of '${event}' of tree '${path}' threw: ${error.stack ?? error.message}`);
          }
        }
      });
    }
  }
  /**
   * Removes all listeners for the specified event that match the given tag.
   *
   * @param event The event name to remove listeners from
   * @param tag The tag used to identify which listeners to remove
   */
  off(event, tag) {
    this._subscriptions.get(tag)?.forEach((sub) => {
      if (!isTimer(sub) && sub.event === event) {
        this._removeListener(sub);
      }
    });
  }
  /**
   * Removes all listeners for the specified tag from the context.
   * This includes both event listeners and timers.
   *
   * @param tag The tag used to identify which listeners to remove
   */
  offAll(tag) {
    this._subscriptions.get(tag)?.forEach((sub) => {
      if (isTimer(sub)) {
        this._cancelTimer(sub);
      } else {
        this._removeListener(sub);
      }
    });
  }
  _index(sub) {
    let subs = this._subscriptions.get(sub.tag);
    if (!subs) {
      subs = /* @__PURE__ */ new Set();
      this._subscriptions.set(sub.tag, subs);
    }
    subs.add(sub);
  }
  _unindex(sub) {
    const subs = this._subscriptions.get(sub.tag);
    if (subs?.delete(sub) && subs.size === 0) {
      this._subscriptions.delete(sub.tag);
    }
  }
  /** Removes the listener if it is still registered, not replaced or removed. */
  _removeListener(listener) {
    const { target, callback } = listener;
    if (callback === void 0) {
      return;
    }
    const listeners = this._listeners.get(listener.event);
    const targetListeners = listeners?.get(target);
    if (targetListeners?.get(callback) !== listener) {
      return;
    }
    targetListeners.delete(callback);
    if (targetListeners.size === 0) {
      listeners.delete(target);
    }
    this._unindex(listener);
    Context._releaseListener(listener);
  }
  static _releaseListener(listener) {
    listener.target = void 0;
    listener.callback = void 0;
    listener.tag = void 0;
  }
  /** The timer has run or is cancelled, its callback and tag are released. */
  _finishTimer(timer) {
    timer.done = true;
    if (this._timerOf.get(timer.callback) === timer) {
      this._timerOf.delete(timer.callback);
    }
    this._unindex(timer);
    timer.callback = void 0;
    timer.tag = void 0;
  }
  /** Cancels a pending timer, it stays in the heap until popped or compacted. */
  _cancelTimer(timer) {
    if (timer.done) {
      return;
    }
    this._finishTimer(timer);
    this._cancelledTimers++;
    this._compactTimers();
  }
  /** Removes the cancelled timers from the heap when they are more than half of it. */
  _compactTimers() {
    const timers = this._timers;
    if (this._cancelledTimers > 32 && this._cancelledTimers > timers.size >> 1) {
      timers.retain((v) => !v.done);
      this._cancelledTimers = 0;
    }
  }
  compileCode(code) {
    let evaluator = this._evaluators[code];
    if (!evaluator) {
      const expr = new ExpressionEvaluator(code);
      if (!expr.dryRun()) {
        throw new Error(`invalid expression: ${code}`);
      }
      evaluator = (envars) => expr.evaluate(envars);
      this._evaluators[code] = evaluator;
    }
    return evaluator;
  }
  registerCode(code, evaluator) {
    this._evaluators[code] = evaluator;
  }
  registerNode(cls) {
    const descriptor = cls.descriptor;
    if (descriptor.doc) {
      let doc = descriptor.doc.replace(/^[\r\n]+/, "");
      const leadingSpace = doc.match(/^ */)?.[0];
      if (leadingSpace) {
        doc = doc.substring(leadingSpace.length).replace(new RegExp(`[\r
]${leadingSpace}`, "g"), "\n").replace(/ +$/, "");
      }
      descriptor.doc = doc;
    }
    this.nodeDefs[descriptor.name] = descriptor;
    this.nodeCtors[descriptor.name] = cls;
  }
  _createTree(treeCfg) {
    const traverse = (cfg) => {
      cfg.input ||= [];
      cfg.output ||= [];
      cfg.children ||= [];
      cfg.args ||= {};
      cfg.conditions?.forEach((v) => v.root && traverse(v.root));
      cfg.children.forEach(traverse);
    };
    traverse(treeCfg.root);
    const root = Node.__createRoot(this, treeCfg);
    if (root.abortsLower) {
      root.warn(`'lower' has no effect: root node has no parent`);
    }
    return root;
  }
}
let treeId = 0;
const isThenable = (value) => !!value && (typeof value === "object" || typeof value === "function") && typeof value.then === "function";
const RUNNING = {};
class Tree {
  context;
  path;
  id = ++treeId;
  debug = false;
  _ticking = false;
  _owner;
  /**
   * @private The last node whose tick started (not necessarily a running one), named in the
   * error of ticking the tree while it's ticking.
   */
  __runningNode = void 0;
  /** @private The current stop scope, read by the nodes while ticking. */
  __stopScope;
  _root;
  _rootBlackboard;
  /** The current scope, switched by `Scope` nodes and condition trees while ticking. */
  _scope;
  _status = "success";
  _states = [];
  _tickException = false;
  /** The scope out of any tick or callback, never stopped. */
  _idleScope = { stopped: false, outer: void 0 };
  /** The scope of `tick`, reused: the tree is ticked only out of any execution. */
  _tickScope = { stopped: false, outer: this._idleScope };
  /**
   * How many executions are on the stack: `tick`, `__tickInCallback`, the callbacks from
   * `bindCallback`, `interrupt` and `clear`. The nodes of an interrupt or a clear are aborted
   * when it is back to 0, after the rest of the outermost execution.
   */
  _executing = 0;
  /** `clear` is called while executing, the tree is cleared when the execution exits. */
  _pendingClear = false;
  /** `clear` is running, a `clear` from its listeners is ignored. */
  _clearing = false;
  /**
   * Interrupted and the running nodes not aborted yet (aborted when the outermost execution
   * exits): set before `INTERRUPTED` is dispatched, another `interrupt` meanwhile (like from its
   * listeners or `onAbort`) does nothing.
   */
  _interrupting = false;
  /** How many times the tree is cleared, a callback bound before a clear is skipped. */
  _clearCount = 0;
  /** The tick count when the node is ticked last time, only recorded in debug mode. */
  _ticked = [];
  _tickCount = 0;
  _loadError;
  constructor(context, owner, path) {
    this.context = context;
    this.path = path;
    this._rootBlackboard = this._scope = new Blackboard(this);
    this.__stopScope = this._idleScope;
    this._owner = owner;
    Promise.resolve(this.context.loadTree(this.path)).catch((e) => {
      const error = e instanceof Error ? e : new Error(String(e));
      this._loadError = error;
      console.error(`behavior3: load tree '${this.path}' failed: ${error.stack ?? error.message}`);
    });
  }
  get owner() {
    return this._owner;
  }
  /**
   * The blackboard of the current scope. Outside a tick it is the root blackboard of the tree,
   * inside a `Scope` node or a condition tree it is the overlay of the scope.
   */
  get blackboard() {
    return this._scope;
  }
  /** @private The root blackboard, for the framework only. */
  get __rootBlackboard() {
    return this._rootBlackboard;
  }
  /** @private Sets the current scope and returns the previous one, restore it with `finally`. */
  __swapScope(scope) {
    const outer = this._scope;
    this._scope = scope;
    return outer;
  }
  /** @private Runs `fn` in the scope. */
  __withScope(scope, fn) {
    const outer = this.__swapScope(scope);
    try {
      return fn();
    } finally {
      this._scope = outer;
    }
  }
  /**
   * Binds a callback to the current scope, call it in `onTick` when registering a listener or
   * a timer. The returned function runs `fn` in the scope where it was bound, even if that
   * `Scope` or condition tree has ended (like a closure): `tree.blackboard` is the bound scope,
   * and the children ticked by `__tickInCallback` run in it.
   *
   * `fn` must be synchronous: the scope is bound while `fn` runs, the code after an `await`
   * would run in whatever scope is current then. An async `fn` is a compile error, and throws
   * when called. For an async task, bind the synchronous callback called when it completes:
   * `task.then(tree.bindCallback((result) => { ... }))`.
   *
   * The returned function does nothing and returns `undefined` once the tree is cleared, a
   * callback the tree can't remove (like a promise) doesn't run on the cleared tree.
   */
  bindCallback(fn) {
    const scope = this._scope;
    const cleared = this._clearCount;
    return (...args) => {
      if (this._clearCount !== cleared) {
        return void 0;
      }
      const outer = this.__swapScope(scope);
      this._executing++;
      try {
        const result = fn(...args);
        if (isThenable(result)) {
          throw new Error(`tree '${this.path}': the callback of bindCallback must be synchronous, the code after 'await' would run out of the bound scope`);
        }
        return result;
      } finally {
        this._scope = outer;
        this._exitExecution();
      }
    };
  }
  get root() {
    return this._root ||= this.context.trees[this.path];
  }
  /** Whether the tree is loaded. */
  get ready() {
    return !!this.root;
  }
  /**
   * The error of a failed load, `undefined` while loading or once loaded. A failed tree stays
   * failed, `tick` returns `error`; retry in the `loadTree` of the context if needed.
   */
  get loadError() {
    return this.root ? void 0 : this._loadError;
  }
  get status() {
    return this._status;
  }
  get ticking() {
    return this._ticking;
  }
  /**
   * Whether the tree is executing: ticking, ticking its nodes in a callback (like `Listen` and
   * `Delay`), running a callback from `bindCallback`, interrupting (`INTERRUPTED` listeners,
   * `onAbort`) or clearing. It can't be ticked meanwhile.
   */
  get executing() {
    return this._executing > 0;
  }
  /**
   * Clears the tree: dispatches `CLEANED`, interrupts the tree (`INTERRUPTED`, `onAbort` of the
   * running nodes), calls `onClear` of every node, then clears the states, the blackboard and
   * the listeners.
   *
   * Called while the tree is executing (in `tick`, a callback ticking the nodes or a callback
   * from `bindCallback`), it stops the execution and clears the tree when the outermost one
   * exits, still in the same call stack: the nodes on the stack must not go on with the cleared
   * states, and the rest of a callback (like `Delay` restoring its cached variables) runs
   * before the clear.
   */
  clear() {
    if (this._clearing) {
      return;
    } else if (this._executing > 0) {
      this._pendingClear = true;
      this._stopAll();
      return;
    }
    this._doClear();
  }
  /**
   * Clears the tree from the root blackboard, the whole tree is cleared in it. An execution: the
   * tree can't be ticked by its listeners, `onAbort` or `onClear`.
   */
  _doClear() {
    this._pendingClear = false;
    this._clearing = true;
    this._executing++;
    const outer = this.__swapScope(this._rootBlackboard);
    try {
      this.context.__dispatchIsolated(this.path, "treeCleaned", this);
      this.interrupt();
      if (this._interrupting) {
        this._doInterrupt();
      }
      if (this.root) {
        this._clearAll(this.root);
      }
      this.debug = false;
      this._interrupting = false;
      this._status = "success";
      this._states.length = 0;
      this._rootBlackboard.clear();
      this.context.offAll(this);
      this._clearCount++;
    } finally {
      this._scope = outer;
      this._clearing = false;
      this._executing--;
    }
  }
  /**
   * Stops the nodes of the current scope and the outer ones: the tree is interrupted or cleared.
   */
  _stopAll() {
    for (let scope = this.__stopScope; scope !== this._idleScope; scope = scope.outer) {
      scope.stopped = true;
    }
  }
  /**
   * Leaves an execution. Out of the outermost one, clears the tree if `clear` was called, or
   * aborts the running nodes if `interrupt` was called.
   */
  _exitExecution() {
    if (--this._executing === 0) {
      if (this._pendingClear) {
        this._doClear();
      } else if (this._interrupting) {
        this._executing++;
        try {
          this._doInterrupt();
        } finally {
          this._exitExecution();
        }
      }
    }
  }
  /**
   * Interrupts the tree: dispatches `INTERRUPTED`, then aborts the running nodes when the
   * outermost execution exits: right away when the tree is idle, otherwise after the rest of the
   * tick or the callback, whose nodes stop. Once per interruption: an `interrupt` before the
   * nodes are aborted does nothing.
   */
  interrupt() {
    if (this._interrupting || this._status !== "running" && !this._ticking) {
      return;
    }
    this._interrupting = true;
    this._stopAll();
    this._executing++;
    try {
      this.context.__dispatchIsolated(this.path, "treeInterrupted", this);
    } finally {
      this._exitExecution();
    }
  }
  /**
   * @private The tree is being interrupted or cleared: from `interrupt` or `clear` until the
   * nodes are aborted or cleared. The callbacks meanwhile (like of an event dispatched by an
   * `INTERRUPTED` listener, `onAbort` or `onClear`) don't tick the nodes of the tree, except
   * `Listen` on the events of the tree itself (`INTERRUPTED`, `CLEANED`).
   */
  get __tearingDown() {
    return this._interrupting || this._pendingClear || this._clearing;
  }
  /**
   * @private Ticks the node in an async callback (like `Listen` and `Delay`), which is
   * independent of `tick`. An error or an exception only stops this subtree without affecting
   * the tree, and the running nodes left in the subtree are aborted.
   *
   * @param scope The scope to tick the node in, the current scope by default: the bound scope in
   * a callback from `bindCallback`, the root blackboard in a callback outside the tick.
   * @param lifecycle A callback of an event of the tree itself (like `Listen(CLEANED)`), which
   * ticks the node even while the tree is torn down (`__tearingDown`).
   */
  __tickInCallback(node, scope = this._scope, lifecycle = false) {
    if (!lifecycle && this.__tearingDown) {
      if (this.debug) {
        node.warn("not ticked in a callback: the tree is being interrupted or cleared");
      }
      return;
    }
    const runningNode = this.__runningNode;
    const outer = this.__stopScope;
    const stop = { stopped: false, outer };
    this.__stopScope = stop;
    const outerScope = this.__swapScope(scope);
    const frameDepth = Node.__frameDepth;
    this._executing++;
    try {
      try {
        if (node.tick(this) === "running") {
          this.__abortAll(node);
        }
      } finally {
        Node.__frameDepth = frameDepth;
        this._scope = outerScope;
        this.__stopScope = outer;
      }
      this.__runningNode = runningNode;
    } finally {
      this._exitExecution();
    }
  }
  /** @private Called when a node throws, dispatches `EXCEPTION` and stops the tick. */
  __exception(node, error) {
    this.context.__dispatchIsolated(this.path, "treeException", this, error, node);
    const scope = this.__stopScope;
    if (scope !== this._tickScope && scope !== this._idleScope) {
      scope.stopped = true;
    } else {
      this._tickException = true;
      this.interrupt();
    }
  }
  /**
   * Gets the state of the node, which is kept while the node is running.
   */
  getState(node) {
    const value = this._states[node.index];
    return value === RUNNING ? void 0 : value;
  }
  /**
   * Sets the state of the node, call it when returning `running`.
   * The state is cleared when the node finishes or is aborted.
   */
  setState(node, value) {
    this._ensureStates(node.index);
    this._states[node.index] = value ?? RUNNING;
  }
  /**
   * Whether the node returned `running` in the last tick and has not finished or been aborted.
   */
  isRunning(node) {
    return this._states[node.index] !== void 0;
  }
  /** @private */
  __markRunning(node) {
    this._ensureStates(node.index);
    this._states[node.index] = RUNNING;
  }
  /** @private */
  __clearState(node) {
    if (node.index < this._states.length) {
      this._states[node.index] = void 0;
    }
  }
  /** @private */
  __markTicked(node) {
    this._ticked[node.index] = this._tickCount;
  }
  /**
   * Debug mode only: a running node which is not ticked in this tick has been left behind by
   * its parent without being aborted, it will resume from the stale state next time.
   */
  _checkMissingAbort(node) {
    if (this.isRunning(node) && this._ticked[node.index] !== this._tickCount) {
      node.warn(`still running but not ticked in this tick, missing abort?`);
    }
    for (const child of node.children) {
      this._checkMissingAbort(child);
    }
  }
  /** Keeps the states array packed, a sparse array is much slower. */
  _ensureStates(index) {
    const states = this._states;
    while (states.length <= index) {
      states.push(void 0);
    }
  }
  tick() {
    const { context, root } = this;
    if (!root) {
      return this._loadError ? "error" : "failure";
    }
    if (this.debug) {
      console.debug(`---------------- debug ai: ${this.path} --------------------`);
    }
    if (this._ticking) {
      const node = this.__runningNode;
      throw new Error(`tree '${this.path}' already ticking: ${node?.name}#${node?.id}`);
    } else if (this._executing > 0) {
      throw new Error(`tree '${this.path}' is executing (a callback, an abort or a clear), it can't be ticked until it returns`);
    }
    this._ticking = true;
    this._tickException = false;
    const tickScope = this._tickScope;
    tickScope.stopped = false;
    this.__stopScope = tickScope;
    const outerScope = this.__swapScope(this._rootBlackboard);
    const frameDepth = Node.__frameDepth;
    this._executing++;
    let cleared = false;
    try {
      const status = root.tick(this);
      if (status === "running") {
        this._status = "running";
      } else {
        this._status = status;
        this.__runningNode = void 0;
        context.__dispatchIsolated(this.path, "treeTicked", this, status);
      }
      if (this.debug && !tickScope.stopped) {
        this._checkMissingAbort(root);
      }
      this._tickCount++;
    } finally {
      cleared = this._pendingClear;
      Node.__frameDepth = frameDepth;
      this._scope = outerScope;
      this.__stopScope = this._idleScope;
      this._ticking = false;
      this._exitExecution();
    }
    return cleared ? "interrupted" : this._status;
  }
  _doInterrupt() {
    const values = this._rootBlackboard.values;
    this._status = this._tickException ? "exception" : "interrupted";
    this._tickException = false;
    const outer = this.__swapScope(this._rootBlackboard);
    try {
      if (this.root) {
        this.__abortAll(this.root);
      }
    } finally {
      this._scope = outer;
      this._interrupting = false;
    }
    this._states.length = 0;
    for (const key in values) {
      if (Blackboard.isTempVar(key)) {
        delete values[key];
      }
    }
  }
  /**
   * @private Calls `onAbort` of every running node in the current scope, the running path may be
   * broken when interrupted.
   */
  __abortAll(node) {
    for (const condition of node.conditions) {
      this.__abortAll(condition.root);
    }
    const scope = node.__isScope ? this.getState(node) : void 0;
    const outer = scope ? this.__swapScope(scope) : void 0;
    try {
      for (const child of node.children) {
        this.__abortAll(child);
      }
    } finally {
      if (outer) {
        this._scope = outer;
      }
    }
    if (this.isRunning(node)) {
      try {
        node.onAbort(this);
      } catch (e) {
        node.error(`${e instanceof Error ? e.message : e}`);
      }
      this.__clearState(node);
    }
  }
  /** Calls `onClear` of every node, including the nodes of the condition trees. */
  _clearAll(node) {
    for (const condition of node.conditions) {
      this._clearAll(condition.root);
    }
    for (const child of node.children) {
      this._clearAll(child);
    }
    try {
      node.onClear(this);
    } catch (e) {
      node.error(`${e instanceof Error ? e.message : e}`);
    }
  }
}
_Calculate_decorators = [registerNode];
class Calculate extends (_a = Node) {
  constructor(context, cfg) {
    super(context, cfg);
    if (typeof this.args.value !== "string" || this.args.value.length === 0) {
      this.throw(`args.value is not a expr string`);
    }
    context.compileCode(this.args.value);
  }
  onTick(tree, _input, output) {
    let value;
    try {
      value = tree.blackboard.eval(this.args.value);
    } catch (e) {
      this.warn(e instanceof Error ? e.message : String(e));
      return "error";
    }
    output.push(value);
    return "success";
  }
  static get descriptor() {
    return {
      name: "Calculate",
      type: "Action",
      group: ["Core"],
      children: 0,
      status: ["success"],
      desc: "\u8BA1\u7B97\u8868\u8FBE\u5F0F\uFF0C\u7ED3\u679C\u5199\u5165\u8F93\u51FA\u53D8\u91CF",
      args: [{ name: "value", type: "expr", desc: "\u8868\u8FBE\u5F0F" }],
      output: ["\u8BA1\u7B97\u7ED3\u679C"],
      doc: `
                + \u7528\u9ED1\u677F\u53D8\u91CF\u8BA1\u7B97 \`\u8868\u8FBE\u5F0F\`\uFF0C\u7ED3\u679C\u5199\u5165 \`\u8BA1\u7B97\u7ED3\u679C\`\uFF0C\u8FD4\u56DE \`success\`
                + \u6C42\u503C\u51FA\u9519\u65F6\uFF08\u6BD4\u5982\u5F15\u7528\u4E86\u4E0D\u5B58\u5728\u7684\u53D8\u91CF\uFF09\uFF0C\u8FD4\u56DE \`error\`
            `
    };
  }
}
_init = __decoratorStart(_a);
Calculate = __decorateElement(_init, 0, "Calculate", _Calculate_decorators, Calculate);
__runInitializers(_init, 1, Calculate);
_Concat_decorators = [registerNode];
class Concat extends (_b = Node) {
  onTick(tree, input, output) {
    const [arr1, arr2] = input;
    if (!Array.isArray(arr1) || !Array.isArray(arr2)) {
      this.warn(`invalid array: ${arr1} or ${arr2}`);
      return "error";
    }
    output.push(arr1.concat(arr2));
    return "success";
  }
  static get descriptor() {
    return {
      name: "Concat",
      type: "Action",
      group: ["Core"],
      children: 0,
      status: ["success", "failure"],
      desc: "\u62FC\u63A5\u4E24\u4E2A\u6570\u7EC4",
      input: ["\u6570\u7EC41", "\u6570\u7EC42"],
      output: ["\u65B0\u6570\u7EC4"],
      doc: `
                + \u628A \`\u6570\u7EC41\` \u548C \`\u6570\u7EC42\` \u62FC\u63A5\u6210\u65B0\u6570\u7EC4\u5199\u5165 \`\u65B0\u6570\u7EC4\`\uFF0C\u539F\u6570\u7EC4\u4E0D\u53D8\uFF0C\u8FD4\u56DE \`success\`
                + \u4EFB\u4E00\u8F93\u5165\u4E0D\u662F\u6570\u7EC4\u65F6\uFF0C\u8FD4\u56DE \`error\`
            `
    };
  }
}
_init2 = __decoratorStart(_b);
Concat = __decorateElement(_init2, 0, "Concat", _Concat_decorators, Concat);
__runInitializers(_init2, 1, Concat);
_GetField_decorators = [registerNode];
class GetField extends (_c = Node) {
  onTick(tree, input, output) {
    const [obj] = input;
    if (typeof obj !== "object" || !obj) {
      this.warn(`invalid object: ${obj}`);
      return "error";
    }
    const args = this.args;
    const field = this._checkOneof(input, 1, args.field);
    if (field === ERROR) {
      return "error";
    } else if (typeof field !== "string" && typeof field !== "number") {
      this.warn(`invalid field: ${field}`);
      return "error";
    }
    const value = obj[field];
    if (value !== void 0 && value !== null) {
      output.push(value);
      return "success";
    } else {
      return "failure";
    }
  }
  static get descriptor() {
    return {
      name: "GetField",
      type: "Action",
      group: ["Core"],
      children: 0,
      status: ["success", "failure"],
      desc: "\u8BFB\u53D6\u5BF9\u8C61\u7684\u5B57\u6BB5\u503C",
      args: [
        {
          name: "field",
          type: "string?",
          desc: "\u5B57\u6BB5\u540D",
          oneof: "\u5B57\u6BB5\u540D"
        }
      ],
      input: ["\u5BF9\u8C61", "\u5B57\u6BB5\u540D?"],
      output: ["\u5B57\u6BB5\u503C"],
      doc: `
                + \u8BFB\u53D6 \`\u5BF9\u8C61[\u5B57\u6BB5\u540D]\` \u5199\u5165 \`\u5B57\u6BB5\u503C\`\uFF0C\`\u5B57\u6BB5\u540D\` \u53EF\u4EE5\u7528\u53C2\u6570\u6216\u8F93\u5165\u53D8\u91CF\u6307\u5B9A
                + \u5B57\u6BB5\u503C\u4E0D\u4E3A \`undefined\` \u6216 \`null\` \u65F6\u8FD4\u56DE \`success\`\uFF0C\u5426\u5219\u8FD4\u56DE \`failure\`
                + \u8F93\u5165\u4E0D\u662F\u5BF9\u8C61\uFF0C\u6216\u8005\u5B57\u6BB5\u540D\u4E0D\u662F \`string\` \u6216 \`number\` \u65F6\uFF0C\u8FD4\u56DE \`error\`
            `
    };
  }
}
_init3 = __decoratorStart(_c);
GetField = __decorateElement(_init3, 0, "GetField", _GetField_decorators, GetField);
__runInitializers(_init3, 1, GetField);
_Index_decorators = [registerNode];
class Index extends (_d = Node) {
  onTick(tree, input, output) {
    const [arr] = input;
    if (!Array.isArray(arr)) {
      this.warn(`invalid array: ${arr}`);
      return "error";
    }
    const index = this._checkOneof(input, 1, this.args.index);
    if (index === ERROR) {
      return "error";
    } else if (typeof index !== "number" || isNaN(index)) {
      this.warn(`invalid index: ${index}`);
      return "error";
    }
    const value = arr[index];
    if (value !== void 0 && value !== null) {
      output.push(value);
      return "success";
    }
    return "failure";
  }
  static get descriptor() {
    return {
      name: "Index",
      type: "Action",
      group: ["Core"],
      children: 0,
      status: ["success", "failure"],
      desc: "\u7D22\u5F15\u8F93\u5165\u7684\u6570\u7EC4",
      args: [
        {
          name: "index",
          type: "int?",
          desc: "\u7D22\u5F15",
          oneof: "\u7D22\u5F15"
        }
      ],
      input: ["\u6570\u7EC4", "\u7D22\u5F15?"],
      output: ["\u503C"],
      doc: `
                + \u5408\u6CD5\u5143\u7D20\u4E0D\u5305\u62EC \`undefined\` \u548C \`null\`
                + \u7D22\u5F15\u6570\u7EC4\u7684\u65F6\u5019\uFF0C\u7B2C\u4E00\u4E2A\u5143\u7D20\u7684\u7D22\u5F15\u4E3A 0
                + \u53EA\u6709\u7D22\u5F15\u5230\u6709\u5408\u6CD5\u5143\u7D20\u65F6\u5019\u624D\u4F1A\u8FD4\u56DE \`success\`\uFF0C\u5426\u5219\u8FD4\u56DE \`failure\`
                + \u8F93\u5165\u4E0D\u662F\u6570\u7EC4\uFF0C\u6216\u8005\u7D22\u5F15\u4E0D\u662F\u6570\u5B57\u65F6\uFF0C\u8FD4\u56DE \`error\`
            `
    };
  }
}
_init4 = __decoratorStart(_d);
Index = __decorateElement(_init4, 0, "Index", _Index_decorators, Index);
__runInitializers(_init4, 1, Index);
_JustFailure_decorators = [registerNode];
class JustFailure extends (_e = Node) {
  onTick(tree) {
    return "failure";
  }
  static get descriptor() {
    return {
      name: "JustFailure",
      type: "Action",
      group: ["Core"],
      children: 0,
      status: ["failure"],
      desc: "\u4E0D\u505A\u4EFB\u4F55\u4E8B\uFF0C\u76F4\u63A5\u8FD4\u56DE\u5931\u8D25"
    };
  }
}
_init5 = __decoratorStart(_e);
JustFailure = __decorateElement(_init5, 0, "JustFailure", _JustFailure_decorators, JustFailure);
__runInitializers(_init5, 1, JustFailure);
_JustSuccess_decorators = [registerNode];
class JustSuccess extends (_f = Node) {
  onTick(tree) {
    return "success";
  }
  static get descriptor() {
    return {
      name: "JustSuccess",
      type: "Action",
      group: ["Core"],
      children: 0,
      status: ["success"],
      desc: "\u4E0D\u505A\u4EFB\u4F55\u4E8B\uFF0C\u76F4\u63A5\u8FD4\u56DE\u6210\u529F",
      doc: `
                + \u5E38\u7528\u4F5C\u5360\u4F4D\uFF0C\u6EE1\u8DB3\u8282\u70B9\u5BF9\u5B50\u8282\u70B9\u6570\u91CF\u7684\u8981\u6C42\uFF0C\u6BD4\u5982 \`IfElse\` \u7684\u7A7A\u5206\u652F
            `
    };
  }
}
_init6 = __decoratorStart(_f);
JustSuccess = __decorateElement(_init6, 0, "JustSuccess", _JustSuccess_decorators, JustSuccess);
__runInitializers(_init6, 1, JustSuccess);
_Let_decorators = [registerNode];
class Let extends (_g = Node) {
  onTick(tree, input, output) {
    const value = this._checkOneof(input, 0, this._ownArg("value"), null);
    output.push(value);
    return "success";
  }
  static get descriptor() {
    return {
      name: "Let",
      type: "Action",
      group: ["Core"],
      children: 0,
      status: ["success"],
      desc: "\u7ED9\u53D8\u91CF\u8D4B\u503C",
      input: ["\u6E90\u53D8\u91CF?"],
      args: [
        {
          name: "value",
          type: "json?",
          desc: "\u503C",
          oneof: "\u6E90\u53D8\u91CF"
        }
      ],
      output: ["\u76EE\u6807\u53D8\u91CF"],
      doc: `
                + \u628A \`\u503C\` \u6216 \`\u6E90\u53D8\u91CF\` \u7684\u503C\u5199\u5165 \`\u76EE\u6807\u53D8\u91CF\`\uFF0C\u8FD4\u56DE \`success\`
                + \u7528 \`\u6E90\u53D8\u91CF\` \u65F6\uFF0C\u76F8\u5F53\u4E8E\u7ED9\u5DF2\u6709\u7684\u503C\u6362\u4E00\u4E2A\u53D8\u91CF\u540D
                + \u90FD\u6CA1\u6709\u914D\u7F6E\uFF0C\u6216\u8005 \`\u503C\` \u4E3A \`null\` \u65F6\uFF0C\u6E05\u9664 \`\u76EE\u6807\u53D8\u91CF\`
            `
    };
  }
}
_init7 = __decoratorStart(_g);
Let = __decorateElement(_init7, 0, "Let", _Let_decorators, Let);
__runInitializers(_init7, 1, Let);
var LogLevel;
(function(LogLevel2) {
  LogLevel2["LOG"] = "log";
  LogLevel2["INFO"] = "info";
  LogLevel2["DEBUG"] = "debug";
  LogLevel2["WARN"] = "warn";
  LogLevel2["ERROR"] = "error";
})(LogLevel || (LogLevel = {}));
_Log_decorators = [registerNode];
class Log extends (_h = Node) {
  onTick(tree, input) {
    const [inputMsg] = input;
    const args = this.args;
    const level = args.level ?? LogLevel.LOG;
    let print = console.log;
    let prefix = "";
    switch (level) {
      case LogLevel.INFO:
        print = console.info;
        prefix = "behavior3 -> info:";
        break;
      case LogLevel.DEBUG:
        print = console.debug;
        prefix = "behavior3 -> debug:";
        break;
      case LogLevel.WARN:
        print = console.warn;
        prefix = "behavior3 -> warn:";
        break;
      case LogLevel.ERROR:
        print = console.error;
        prefix = "behavior3 -> error:";
        break;
      case LogLevel.LOG:
      default:
        print = console.log;
        prefix = "behavior3 -> log:";
        break;
    }
    print.call(console, prefix, args.message, inputMsg ?? "");
    return "success";
  }
  static get descriptor() {
    return {
      name: "Log",
      type: "Action",
      group: ["Core"],
      children: 0,
      status: ["success"],
      desc: "\u6253\u5370\u65E5\u5FD7",
      input: ["\u9644\u52A0\u5185\u5BB9?"],
      args: [
        {
          name: "message",
          type: "string",
          desc: "\u65E5\u5FD7\u5185\u5BB9"
        },
        {
          name: "level",
          type: "string",
          desc: "\u65E5\u5FD7\u7EA7\u522B",
          default: LogLevel.LOG,
          options: [
            {
              source: [
                { name: "LOG", value: LogLevel.LOG },
                { name: "INFO", value: LogLevel.INFO },
                { name: "DEBUG", value: LogLevel.DEBUG },
                { name: "WARN", value: LogLevel.WARN },
                { name: "ERROR", value: LogLevel.ERROR }
              ]
            }
          ]
        }
      ],
      doc: `
                + \u6309 \`\u65E5\u5FD7\u7EA7\u522B\` \u6253\u5370 \`\u65E5\u5FD7\u5185\u5BB9\`\uFF0C\u914D\u7F6E\u4E86 \`\u9644\u52A0\u5185\u5BB9\` \u65F6\u628A\u5B83\u7684\u503C\u6253\u5370\u5728\u540E\u9762
                + \u603B\u662F\u8FD4\u56DE \`success\`
            `
    };
  }
}
_init8 = __decoratorStart(_h);
Log = __decorateElement(_init8, 0, "Log", _Log_decorators, Log);
__runInitializers(_init8, 1, Log);
var Op;
(function(Op2) {
  Op2[Op2["abs"] = 0] = "abs";
  Op2[Op2["ceil"] = 1] = "ceil";
  Op2[Op2["floor"] = 2] = "floor";
  Op2[Op2["round"] = 3] = "round";
  Op2[Op2["sign"] = 4] = "sign";
  Op2[Op2["sin"] = 5] = "sin";
  Op2[Op2["cos"] = 6] = "cos";
  Op2[Op2["tan"] = 7] = "tan";
  Op2[Op2["atan2"] = 8] = "atan2";
  Op2[Op2["pow"] = 9] = "pow";
  Op2[Op2["sqrt"] = 10] = "sqrt";
  Op2[Op2["log"] = 11] = "log";
  Op2[Op2["min"] = 12] = "min";
  Op2[Op2["max"] = 13] = "max";
  Op2[Op2["random"] = 14] = "random";
  Op2[Op2["randInt"] = 15] = "randInt";
  Op2[Op2["randFloat"] = 16] = "randFloat";
  Op2[Op2["sum"] = 17] = "sum";
  Op2[Op2["average"] = 18] = "average";
  Op2[Op2["product"] = 19] = "product";
})(Op || (Op = {}));
_MathNode_decorators = [registerNode];
class MathNode extends (_i = Node) {
  _op;
  constructor(context, cfg) {
    super(context, cfg);
    this._op = Op[cfg.args.op];
    if (this._op === void 0) {
      throw new Error(`unknown op: ${cfg.args.op}`);
    }
  }
  onTick(tree, input, output) {
    const op = this._op;
    const args = this.args;
    const inputValues = input.filter((value) => value !== void 0).map(Number);
    const values = [];
    if (args.value1 !== void 0) {
      values[0] = args.value1;
    } else if (inputValues.length > 0) {
      values[0] = inputValues[0];
    }
    if (args.value2 !== void 0) {
      values[1] = args.value2;
    } else if (inputValues.length > 1) {
      values[1] = inputValues[1];
    }
    if (inputValues.length > 2) {
      values.push(...inputValues.slice(2));
    }
    if (values.length === 0 && op !== Op.random && op !== Op.randInt && op !== Op.randFloat) {
      this.warn("at least one parameter is required");
      return "error";
    }
    let result;
    switch (op) {
      case Op.abs: {
        if (values.length !== 1) {
          this.warn("abs operation requires exactly one parameter");
          return "error";
        }
        result = Math.abs(values[0]);
        break;
      }
      case Op.ceil: {
        if (values.length !== 1) {
          this.warn("ceil operation requires exactly one parameter");
          return "error";
        }
        result = Math.ceil(values[0]);
        break;
      }
      case Op.floor: {
        if (values.length !== 1) {
          this.warn("floor operation requires exactly one parameter");
          return "error";
        }
        result = Math.floor(values[0]);
        break;
      }
      case Op.round: {
        if (values.length !== 1) {
          this.warn("round operation requires exactly one parameter");
          return "error";
        }
        result = Math.round(values[0]);
        break;
      }
      case Op.sin: {
        if (values.length !== 1) {
          this.warn("sin operation requires exactly one parameter");
          return "error";
        }
        result = Math.sin(values[0]);
        break;
      }
      case Op.cos: {
        if (values.length !== 1) {
          this.warn("cos operation requires exactly one parameter");
          return "error";
        }
        result = Math.cos(values[0]);
        break;
      }
      case Op.tan: {
        if (values.length !== 1) {
          this.warn("tan operation requires exactly one parameter");
          return "error";
        }
        result = Math.tan(values[0]);
        break;
      }
      case Op.pow: {
        if (values.length !== 2) {
          this.warn("pow operation requires exactly two parameters");
          return "error";
        }
        result = Math.pow(values[0], values[1]);
        break;
      }
      case Op.sqrt: {
        if (values.length !== 1) {
          this.warn("sqrt operation requires exactly one parameter");
          return "error";
        }
        result = Math.sqrt(values[0]);
        break;
      }
      case Op.log: {
        if (values.length !== 1) {
          this.warn("log operation requires exactly one parameter");
          return "error";
        }
        result = Math.log(values[0]);
        break;
      }
      case Op.min: {
        result = Math.min(...values);
        break;
      }
      case Op.max: {
        result = Math.max(...values);
        break;
      }
      case Op.sum: {
        result = values.reduce((a, b) => a + b, 0);
        break;
      }
      case Op.average: {
        result = values.reduce((a, b) => a + b, 0) / values.length;
        break;
      }
      case Op.product: {
        result = values.reduce((a, b) => a * b, 1);
        break;
      }
      case Op.sign: {
        if (values.length !== 1) {
          this.warn("sign operation requires exactly one parameter");
          return "error";
        }
        result = Math.sign(values[0]);
        break;
      }
      case Op.atan2: {
        if (values.length !== 2) {
          this.warn("atan2 operation requires exactly two parameters");
          return "error";
        }
        result = Math.atan2(values[0], values[1]);
        break;
      }
      case Op.random: {
        result = Math.random();
        break;
      }
      case Op.randInt: {
        if (values.length !== 2) {
          this.warn("randInt operation requires two parameters (min and max)");
          return "error";
        }
        const min = Math.ceil(values[0]);
        const max = Math.floor(values[1]);
        if (min > max) {
          this.warn("minimum value cannot be greater than maximum value");
          return "error";
        }
        result = Math.floor(Math.random() * (max - min + 1)) + min;
        break;
      }
      case Op.randFloat: {
        if (values.length !== 2) {
          this.warn("randFloat operation requires two parameters (min and max)");
          return "error";
        }
        if (values[0] > values[1]) {
          this.warn("minimum value cannot be greater than maximum value");
          return "error";
        }
        result = Math.random() * (values[1] - values[0]) + values[0];
        break;
      }
      default: {
        return "failure";
      }
    }
    if (isNaN(result)) {
      this.warn(`result is NaN: ${result}`);
      return "error";
    }
    output.push(result);
    return "success";
  }
  static get descriptor() {
    return {
      name: "Math",
      type: "Action",
      group: ["Core"],
      desc: "\u6570\u5B66\u8FD0\u7B97\uFF0C\u7ED3\u679C\u5199\u5165\u8F93\u51FA\u53D8\u91CF",
      doc: `
                + \u6309 \`\u8FD0\u7B97\u7C7B\u578B\` \u8BA1\u7B97\uFF0C\u7ED3\u679C\u5199\u5165 \`\u7ED3\u679C\`\uFF0C\u8FD4\u56DE \`success\`
                + \u64CD\u4F5C\u6570\uFF1A\u7B2C\u4E00\u3001\u4E8C\u4E2A\u4F18\u5148\u7528\u53C2\u65701\u3001\u53C2\u65702\uFF0C\u6CA1\u6709\u914D\u7F6E\u65F6\u4F9D\u6B21\u53D6\u8F93\u5165\u53D8\u91CF\uFF0C\u5176\u4F59\u8F93\u5165\u53D8\u91CF\u8FFD\u52A0\u5728\u540E\u9762
                + \u4E00\u4E2A\u64CD\u4F5C\u6570\uFF1A\u7EDD\u5BF9\u503C\u3001\u53D6\u6574\u3001\u56DB\u820D\u4E94\u5165\u3001\u7B26\u53F7\u3001\u4E09\u89D2\u51FD\u6570\u3001\u5E73\u65B9\u6839\u3001\u81EA\u7136\u5BF9\u6570
                + \u4E24\u4E2A\u64CD\u4F5C\u6570\uFF1A\u53CD\u6B63\u52072\uFF08y, x\uFF09\u3001\u5E42\u8FD0\u7B97\uFF08\u5E95\u6570, \u6307\u6570\uFF09\u3001\u968F\u673A\u6574\u6570\u548C\u968F\u673A\u6D6E\u70B9\u6570\uFF08\u6700\u5C0F\u503C, \u6700\u5927\u503C\uFF09
                + \u4EFB\u610F\u4E2A\u64CD\u4F5C\u6570\uFF1A\u6700\u5C0F\u503C\u3001\u6700\u5927\u503C\u3001\u6C42\u548C\u3001\u5E73\u5747\u503C\u3001\u4E58\u79EF\uFF1B\u968F\u673A\u6570\u4E0D\u9700\u8981\u64CD\u4F5C\u6570\uFF0C\u8FD4\u56DE [0, 1) \u7684\u968F\u673A\u6570
                + \u64CD\u4F5C\u6570\u4E2A\u6570\u4E0D\u5BF9\u3001\u6700\u5C0F\u503C\u5927\u4E8E\u6700\u5927\u503C\u3001\u7ED3\u679C\u4E3A NaN \u65F6\uFF0C\u8FD4\u56DE \`error\`
            `,
      input: ["\u64CD\u4F5C\u6570..."],
      output: ["\u7ED3\u679C"],
      status: ["success", "failure"],
      args: [
        {
          name: "op",
          type: "string",
          desc: "\u8FD0\u7B97\u7C7B\u578B",
          options: [
            {
              source: [
                // 基础运算
                { name: "\u7EDD\u5BF9\u503C", value: Op[Op.abs] },
                { name: "\u5411\u4E0A\u53D6\u6574", value: Op[Op.ceil] },
                { name: "\u5411\u4E0B\u53D6\u6574", value: Op[Op.floor] },
                { name: "\u56DB\u820D\u4E94\u5165", value: Op[Op.round] },
                { name: "\u7B26\u53F7", value: Op[Op.sign] },
                // 三角函数
                { name: "\u6B63\u5F26", value: Op[Op.sin] },
                { name: "\u4F59\u5F26", value: Op[Op.cos] },
                { name: "\u6B63\u5207", value: Op[Op.tan] },
                { name: "\u53CD\u6B63\u52072", value: Op[Op.atan2] },
                // 幂和对数
                { name: "\u5E42\u8FD0\u7B97", value: Op[Op.pow] },
                { name: "\u5E73\u65B9\u6839", value: Op[Op.sqrt] },
                { name: "\u81EA\u7136\u5BF9\u6570", value: Op[Op.log] },
                // 最值运算
                { name: "\u6700\u5C0F\u503C", value: Op[Op.min] },
                { name: "\u6700\u5927\u503C", value: Op[Op.max] },
                // 随机数
                { name: "\u968F\u673A\u6570", value: Op[Op.random] },
                { name: "\u968F\u673A\u6574\u6570", value: Op[Op.randInt] },
                { name: "\u968F\u673A\u6D6E\u70B9\u6570", value: Op[Op.randFloat] },
                // 其他运算
                { name: "\u6C42\u548C", value: Op[Op.sum] },
                { name: "\u5E73\u5747\u503C", value: Op[Op.average] },
                { name: "\u4E58\u79EF", value: Op[Op.product] }
              ]
            }
          ]
        },
        {
          name: "value1",
          type: "float?",
          desc: "\u53C2\u65701\uFF08\u4F18\u5148\u4E8E\u8F93\u5165\uFF09"
        },
        {
          name: "value2",
          type: "float?",
          desc: "\u53C2\u65702\uFF08\u4F18\u5148\u4E8E\u8F93\u5165\uFF09"
        }
      ]
    };
  }
}
_init9 = __decoratorStart(_i);
MathNode = __decorateElement(_init9, 0, "MathNode", _MathNode_decorators, MathNode);
__runInitializers(_init9, 1, MathNode);
_Now_decorators = [registerNode];
class Now extends (_j = Node) {
  onTick(tree, _input, output) {
    output.push(tree.context.time);
    return "success";
  }
  static get descriptor() {
    return {
      name: "Now",
      type: "Action",
      group: ["Core"],
      children: 0,
      status: ["success"],
      desc: "\u83B7\u53D6\u5F53\u524D\u65F6\u95F4",
      output: ["\u5F53\u524D\u65F6\u95F4"],
      doc: `
                + \u628A \`context.time\` \u5199\u5165 \`\u5F53\u524D\u65F6\u95F4\`\uFF0C\u8FD4\u56DE \`success\`
            `
    };
  }
}
_init10 = __decoratorStart(_j);
Now = __decorateElement(_init10, 0, "Now", _Now_decorators, Now);
__runInitializers(_init10, 1, Now);
_Push_decorators = [registerNode];
class Push extends (_k = Node) {
  onTick(tree, input) {
    const [arr, element] = input;
    if (!Array.isArray(arr)) {
      this.warn(`arr is not an array: ${arr}`);
      return "error";
    }
    arr.push(element);
    return "success";
  }
  static get descriptor() {
    return {
      name: "Push",
      type: "Action",
      group: ["Core"],
      children: 0,
      status: ["success", "failure"],
      desc: "\u5411\u6570\u7EC4\u672B\u5C3E\u6DFB\u52A0\u5143\u7D20",
      input: ["\u6570\u7EC4", "\u5143\u7D20"],
      doc: `
                + \u628A \`\u5143\u7D20\` \u8FFD\u52A0\u5230 \`\u6570\u7EC4\` \u672B\u5C3E\uFF08\u76F4\u63A5\u4FEE\u6539\u539F\u6570\u7EC4\uFF09\uFF0C\u8FD4\u56DE \`success\`
                + \`\u6570\u7EC4\` \u4E0D\u662F\u6570\u7EC4\u65F6\uFF0C\u8FD4\u56DE \`error\`
            `
    };
  }
}
_init11 = __decoratorStart(_k);
Push = __decorateElement(_init11, 0, "Push", _Push_decorators, Push);
__runInitializers(_init11, 1, Push);
_RandomIndex_decorators = [registerNode];
class RandomIndex extends (_l = Node) {
  onTick(tree, input, output) {
    const [arr] = input;
    if (!(arr instanceof Array)) {
      this.warn(`invalid array: ${arr}`);
      return "error";
    }
    if (arr.length === 0) {
      return "failure";
    }
    const idx = Math.floor(Math.random() * arr.length);
    const value = arr[idx];
    if (value !== void 0 && value !== null) {
      output.push(value);
      output.push(idx);
      return "success";
    } else {
      return "failure";
    }
  }
  static get descriptor() {
    return {
      name: "RandomIndex",
      type: "Action",
      group: ["Core"],
      children: 0,
      status: ["success", "failure"],
      desc: "\u4ECE\u6570\u7EC4\u4E2D\u968F\u673A\u53D6\u4E00\u4E2A\u5143\u7D20",
      input: ["\u6570\u7EC4"],
      output: ["\u968F\u673A\u5143\u7D20", "\u7D22\u5F15?"],
      doc: `
                + \u4ECE \`\u6570\u7EC4\` \u4E2D\u968F\u673A\u53D6\u4E00\u4E2A\u5143\u7D20\u5199\u5165 \`\u968F\u673A\u5143\u7D20\`\uFF0C\u5B83\u7684\u4E0B\u6807\u5199\u5165 \`\u7D22\u5F15\`\uFF0C\u8FD4\u56DE \`success\`
                + \u6570\u7EC4\u4E3A\u7A7A\uFF0C\u6216\u8005\u53D6\u5230\u7684\u5143\u7D20\u4E3A \`undefined\` \u6216 \`null\` \u65F6\uFF0C\u8FD4\u56DE \`failure\`
                + \u8F93\u5165\u4E0D\u662F\u6570\u7EC4\u65F6\uFF0C\u8FD4\u56DE \`error\`
            `
    };
  }
}
_init12 = __decoratorStart(_l);
RandomIndex = __decorateElement(_init12, 0, "RandomIndex", _RandomIndex_decorators, RandomIndex);
__runInitializers(_init12, 1, RandomIndex);
_RunTree_decorators = [registerNode];
let _RunTree = class _RunTree extends (_m = Node) {
  /** The kept instances, by path. */
  _subtreesKey;
  /** The instance reused by the runs not keeping it (`keep: false`), at most one. */
  _lastKey;
  constructor(context, cfg) {
    super(context, cfg);
    this._subtreesKey = Blackboard.makePrivateVar(this, "SUBTREES");
    this._lastKey = Blackboard.makePrivateVar(this, "LAST");
  }
  onTick(tree, input, output) {
    let state = tree.getState(this);
    if (!state) {
      const path = this._checkOneof(input, 0, this.args.path);
      if (path === ERROR) {
        return "error";
      } else if (typeof path !== "string" || !path) {
        this.warn(`invalid tree path: ${path}`);
        return "error";
      }
      const { timeout } = this.args;
      const last = this.args.keep === false ? this._last(tree, path) : void 0;
      state = {
        subtree: last ? last.subtree : this._subtree(tree, path),
        last,
        expired: timeout === void 0 ? void 0 : tree.context.time + timeout,
        started: false
      };
    }
    const { subtree } = state;
    if (!subtree.ready) {
      if (subtree.loadError) {
        this.warn(`load tree '${subtree.path}' failed`);
        return "error";
      } else if (state.expired !== void 0 && tree.context.time >= state.expired) {
        this.warn(`load tree '${subtree.path}' timeout`);
        return "error";
      }
      tree.setState(this, state);
      return "running";
    }
    if (subtree.executing) {
      this.throw(`tree '${subtree.path}' is executing (a callback, an abort or a clear), it can't be run again until it returns (it ticks '${tree.path}'?)`);
    }
    if (!state.started) {
      const { blackboard } = subtree;
      for (const key of this.cfg.output) {
        if (key) {
          blackboard.unset(key);
        }
      }
      const keys2 = this.cfg.input;
      for (let i = 1; i < keys2.length; i++) {
        blackboard.set(keys2[i], input[i]);
      }
      state.started = true;
      if (state.last) {
        state.last.dirty = true;
      }
    }
    subtree.debug = tree.debug;
    const status = subtree.tick();
    if (status === "running") {
      tree.setState(this, state);
      return "running";
    }
    const keys = this.cfg.output;
    for (let i = 0; i < keys.length; i++) {
      const value = status === "success" ? subtree.blackboard.get(keys[i]) : void 0;
      output[i] = value === void 0 ? SKIP : value;
    }
    if (state.last) {
      _RunTree._clearLast(state.last);
    }
    if (status === "exception") {
      this.warn(`tree '${subtree.path}' threw an exception`);
      return "error";
    } else if (status === "interrupted") {
      return "failure";
    } else {
      return status;
    }
  }
  onAbort(tree) {
    const state = tree.getState(this);
    if (state?.last) {
      _RunTree._clearLast(state.last);
    } else {
      state?.subtree.interrupt();
    }
  }
  onClear(tree) {
    tree.blackboard.get(this._subtreesKey)?.forEach((subtree) => subtree.clear());
    const last = tree.blackboard.get(this._lastKey);
    if (last) {
      _RunTree._clearLast(last);
    }
  }
  static _clearLast(last) {
    if (last.dirty) {
      last.dirty = false;
      last.subtree.clear();
    }
  }
  /** The subtree instance of the path, reused by this node of the tree. */
  _subtree(tree, path) {
    let subtrees = tree.blackboard.get(this._subtreesKey);
    if (!subtrees) {
      subtrees = /* @__PURE__ */ new Map();
      tree.blackboard.set(this._subtreesKey, subtrees);
    }
    let subtree = subtrees.get(path);
    if (!subtree) {
      subtree = new Tree(tree.context, tree.owner, path);
      subtrees.set(path, subtree);
    }
    return subtree;
  }
  /**
   * The instance of a run not keeping it: the one of the last run if it has the same path (it
   * was cleared when that run ended), otherwise a new one replacing it.
   */
  _last(tree, path) {
    let last = tree.blackboard.get(this._lastKey);
    if (last?.subtree.path !== path) {
      if (last) {
        _RunTree._clearLast(last);
      }
      last = { subtree: new Tree(tree.context, tree.owner, path), dirty: false };
      tree.blackboard.set(this._lastKey, last);
    }
    return last;
  }
  static get descriptor() {
    return {
      name: "RunTree",
      type: "Action",
      group: ["Core"],
      children: 0,
      status: ["success", "failure", "running"],
      deferred: true,
      desc: "\u5728\u72EC\u7ACB\u5B9E\u4F8B\u4E2D\u6267\u884C\u53E6\u4E00\u68F5\u884C\u4E3A\u6811",
      input: ["\u6811\u8DEF\u5F84?", "\u8F93\u5165\u53D8\u91CF..."],
      output: ["\u8F93\u51FA\u53D8\u91CF..."],
      args: [
        { name: "path", type: "string?", desc: "\u6811\u8DEF\u5F84", oneof: "\u6811\u8DEF\u5F84" },
        { name: "timeout", type: "float?", desc: "\u52A0\u8F7D\u8D85\u65F6\u65F6\u95F4" },
        { name: "keep", type: "bool?", desc: "\u4FDD\u7559\u5B50\u6811\u5B9E\u4F8B", default: true }
      ],
      doc: `
                + \u5728\u72EC\u7ACB\u7684\u884C\u4E3A\u6811\u5B9E\u4F8B\u4E2D\u6267\u884C \`\u6811\u8DEF\u5F84\` \u6307\u5B9A\u7684\u6811\uFF0C\u5B50\u6811\u770B\u4E0D\u5230\u8C03\u7528\u65B9\u7684\u53D8\u91CF
                + \u5F00\u59CB\u6267\u884C\u65F6\uFF0C\u628A\u8F93\u5165\u53D8\u91CF\u7684\u503C\u4F20\u7ED9\u5B50\u6811\uFF0C\u53D8\u91CF\u540D\u76F8\u540C
                + \u5B50\u6811\u6210\u529F\u65F6\uFF0C\u628A\u8F93\u51FA\u53D8\u91CF\u4ECE\u5B50\u6811\u5199\u56DE\u8C03\u7528\u65B9\uFF0C\u53D8\u91CF\u540D\u76F8\u540C\uFF1B\u5931\u8D25\u548C \`error\` \u65F6\u4E0D\u5199\u56DE
                + \u8F93\u51FA\u53D8\u91CF\u662F\u8FD9\u4E00\u6B21\u6267\u884C\u7684\u7ED3\u679C\uFF1A\u6BCF\u6B21\u5F00\u59CB\u6267\u884C\u524D\u4F1A\u6E05\u6389\u5B50\u6811\u91CC\u7684\u8F93\u51FA\u53D8\u91CF\uFF0C\u8FD9\u6B21\u6CA1\u5199\u7684\u4E0D\u4F1A\u5199\u56DE\uFF0C\u8C03\u7528\u65B9\u7684\u53D8\u91CF\u4FDD\u6301\u4E0D\u53D8\uFF1B\u8981\u8DE8\u591A\u6B21\u6267\u884C\u7D2F\u8BA1\u7684\u503C\uFF0C\u7528\u522B\u7684\u53D8\u91CF\u540D\u4FDD\u5B58\uFF0C\u7ED3\u675F\u524D\u518D\u8D4B\u7ED9\u8F93\u51FA\u53D8\u91CF
                + \u6811\u8FD8\u6CA1\u52A0\u8F7D\u65F6\u8FD4\u56DE \`running\`\uFF1B\u586B\u4E86 \`timeout\` \u65F6\uFF0C\u8D85\u65F6\u8FD8\u6CA1\u52A0\u8F7D\u5B8C\u8FD4\u56DE \`error\`
                + \u6811\u52A0\u8F7D\u5931\u8D25\u65F6\u8FD4\u56DE \`error\`\uFF0C\u76F4\u5230\u6E05\u7406\u884C\u4E3A\u6811\u524D\u90FD\u4E0D\u4F1A\u91CD\u65B0\u52A0\u8F7D\uFF1B\u9700\u8981\u91CD\u8BD5\u7684\u8BDD\uFF0C\u5728 Context \u7684 \`loadTree\` \u91CC\u5B9E\u73B0
                + \u5B50\u6811\u629B\u5F02\u5E38\u65F6\u8FD4\u56DE \`error\`\uFF0C\u4E0D\u4E2D\u65AD\u8C03\u7528\u65B9
                + \u4E0D\u80FD\u653E\u5728\u6761\u4EF6\u6811\u91CC\uFF0C\u52A0\u8F7D\u65F6\u62A5\u9519\uFF1A\u8FD0\u884C\u7684\u6811\u5230\u8FD0\u884C\u65F6\u624D\u52A0\u8F7D\uFF0C\u52A0\u8F7D\u65F6\u68C0\u67E5\u4E0D\u4E86\uFF1B\u8981\u590D\u7528\u6761\u4EF6\uFF0C\u5728\u7F16\u8F91\u5668\u91CC\u7528\u5B50\u6811
                + \`\u4FDD\u7559\u5B50\u6811\u5B9E\u4F8B\`\uFF08\u9ED8\u8BA4\u5F00\u542F\uFF09\uFF1A\u540C\u4E00\u4E2A\u5355\u4F4D\u4E0A\uFF0C\u540C\u4E00\u4E2A\u8282\u70B9\u5BF9\u540C\u4E00\u4E2A\u8DEF\u5F84\u590D\u7528\u540C\u4E00\u4E2A\u5B50\u6811\u5B9E\u4F8B\uFF0C\u5B50\u6811\u7684\u53D8\u91CF\u3001\`Once\`\u3001\u4FA6\u542C\u548C\u5B9A\u65F6\u5668\u5728\u591A\u6B21\u6267\u884C\u4E4B\u95F4\u4FDD\u7559\uFF0C\u6E05\u7406\u884C\u4E3A\u6811\u65F6\u4E00\u8D77\u6E05\u6389\uFF1B\u8DEF\u5F84\u79CD\u7C7B\u591A\u65F6\uFF0C\u6BCF\u4E2A\u8DEF\u5F84\u90FD\u4F1A\u7559\u4E0B\u4E00\u4E2A\u5B9E\u4F8B
                + \u5173\u95ED \`\u4FDD\u7559\u5B50\u6811\u5B9E\u4F8B\`\uFF1A\u6BCF\u6B21\u6267\u884C\u90FD\u4ECE\u5E72\u51C0\u7684\u5B50\u6811\u5F00\u59CB\uFF0C\u50CF\u666E\u901A\u51FD\u6570\u8C03\u7528\uFF1B\u8FD9\u6B21\u6267\u884C\u7ED3\u675F\uFF08\u5305\u62EC\u88AB\u4E2D\u6B62\uFF09\u65F6\u6E05\u7406\u5B50\u6811\uFF0C\u5B83\u6CE8\u518C\u7684\u4FA6\u542C\u548C\u5B9A\u65F6\u5668\u968F\u4E4B\u79FB\u9664\u3002\u6BCF\u4E2A\u8282\u70B9\u6700\u591A\u7559\u4E00\u4E2A\u5B9E\u4F8B\uFF0C\u8DEF\u5F84\u548C\u4E0A\u6B21\u76F8\u540C\u65F6\u590D\u7528\uFF0C\u4E0D\u540C\u65F6\u66FF\u6362\uFF0C\u9002\u5408\u8DEF\u5F84\u79CD\u7C7B\u591A\u7684\u60C5\u51B5\uFF1B\u5B50\u6811\u91CC\u4F9D\u8D56\u5B9E\u4F8B\u4FDD\u7559\u7684\u8282\u70B9\uFF08\`Once\`\u3001\`Listen\`\u3001\`Delay\`\uFF09\u5728\u8FD9\u79CD\u6A21\u5F0F\u4E0B\u53EA\u5728\u8FD9\u6B21\u6267\u884C\u671F\u95F4\u6709\u6548
            `
    };
  }
};
_init13 = __decoratorStart(_m);
_RunTree = __decorateElement(_init13, 0, "RunTree", _RunTree_decorators, _RunTree);
__runInitializers(_init13, 1, _RunTree);
let RunTree = _RunTree;
_SetField_decorators = [registerNode];
class SetField extends (_n = Node) {
  onTick(tree, input) {
    const [obj] = input;
    if (typeof obj !== "object" || !obj) {
      this.warn(`invalid object: ${obj}`);
      return "error";
    }
    const args = this.args;
    const field = this._checkOneof(input, 1, args.field);
    const value = this._checkOneof(input, 2, this._ownArg("value"), null);
    if (field === ERROR) {
      return "error";
    } else if (typeof field !== "string" && typeof field !== "number") {
      this.warn(`invalid field: ${field}`);
      return "error";
    } else if (value === null || value === void 0) {
      delete obj[field];
      return "success";
    } else {
      obj[field] = value;
      return "success";
    }
  }
  static get descriptor() {
    return {
      name: "SetField",
      type: "Action",
      group: ["Core"],
      children: 0,
      status: ["success", "failure"],
      desc: "\u8BBE\u7F6E\u5BF9\u8C61\u7684\u5B57\u6BB5\u503C",
      input: ["\u5BF9\u8C61", "\u5B57\u6BB5\u540D?", "\u5B57\u6BB5\u503C?"],
      args: [
        { name: "field", type: "string?", desc: "\u5B57\u6BB5\u540D", oneof: "\u5B57\u6BB5\u540D" },
        { name: "value", type: "json?", desc: "\u5B57\u6BB5\u503C", oneof: "\u5B57\u6BB5\u503C" }
      ],
      doc: `
                + \u8BBE\u7F6E \`\u5BF9\u8C61[\u5B57\u6BB5\u540D] = \u5B57\u6BB5\u503C\`\uFF08\u76F4\u63A5\u4FEE\u6539\u539F\u5BF9\u8C61\uFF09\uFF0C\u8FD4\u56DE \`success\`
                + \`\u5B57\u6BB5\u540D\` \u548C \`\u5B57\u6BB5\u503C\` \u90FD\u53EF\u4EE5\u7528\u53C2\u6570\u6216\u8F93\u5165\u53D8\u91CF\u6307\u5B9A
                + \u5B57\u6BB5\u503C\u4E3A \`undefined\` \u6216 \`null\` \u65F6\uFF0C\u5220\u9664\u8BE5\u5B57\u6BB5
                + \u8F93\u5165\u4E0D\u662F\u5BF9\u8C61\uFF0C\u6216\u8005\u5B57\u6BB5\u540D\u4E0D\u662F \`string\` \u6216 \`number\` \u65F6\uFF0C\u8FD4\u56DE \`error\`
            `
    };
  }
}
_init14 = __decoratorStart(_n);
SetField = __decorateElement(_init14, 0, "SetField", _SetField_decorators, SetField);
__runInitializers(_init14, 1, SetField);
_Wait_decorators = [registerNode];
class Wait extends (_o = Node) {
  onTick(tree, input) {
    const expired = tree.getState(this);
    if (expired !== void 0) {
      return tree.context.time >= expired ? "success" : "running";
    }
    const args = this.args;
    let time = this._checkOneof(input, 0, args.time, 0);
    if (args.random) {
      time += (Math.random() - 0.5) * args.random;
    }
    tree.setState(this, tree.context.time + time);
    return "running";
  }
  static get descriptor() {
    return {
      name: "Wait",
      type: "Action",
      group: ["Core"],
      children: 0,
      status: ["success", "running"],
      desc: "\u7B49\u5F85\u4E00\u6BB5\u65F6\u95F4\u540E\u8FD4\u56DE\u6210\u529F",
      input: ["\u7B49\u5F85\u65F6\u95F4?"],
      args: [
        {
          name: "time",
          type: "float?",
          desc: "\u7B49\u5F85\u65F6\u95F4",
          oneof: "\u7B49\u5F85\u65F6\u95F4"
        },
        {
          name: "random",
          type: "float?",
          desc: "\u968F\u673A\u6D6E\u52A8\u8303\u56F4"
        }
      ],
      doc: `
                + \u7B49\u5F85\u671F\u95F4\u8FD4\u56DE \`running\`\uFF0C\u65F6\u95F4\u5230\u4E86\u8FD4\u56DE \`success\`
                + \u914D\u7F6E\u4E86 \`\u968F\u673A\u6D6E\u52A8\u8303\u56F4\` \u65F6\uFF0C\u5B9E\u9645\u7B49\u5F85\u65F6\u95F4\u5728 \`\u7B49\u5F85\u65F6\u95F4 \xB1 \u968F\u673A\u6D6E\u52A8\u8303\u56F4 / 2\` \u5185\u968F\u673A
            `
    };
  }
}
_init15 = __decoratorStart(_o);
Wait = __decorateElement(_init15, 0, "Wait", _Wait_decorators, Wait);
__runInitializers(_init15, 1, Wait);
_WaitForEvent_decorators = [registerNode];
class WaitForEvent extends (_p = Node) {
  onTick(tree) {
    const time = tree.context.time;
    const state = tree.getState(this);
    if (state === void 0) {
      const newState = { triggered: false, expired: time + 5, cancel: () => {
      } };
      newState.cancel = tree.context.on(this.args.event, () => {
        newState.triggered = true;
        newState.cancel();
      }, tree);
      tree.setState(this, newState);
    } else if (state.triggered) {
      return "success";
    } else if (time >= state.expired) {
      state.expired = time + 5;
      this.debug(`wait for event: ${this.args.event}`);
    }
    return "running";
  }
  onAbort(tree) {
    tree.getState(this)?.cancel();
  }
  static get descriptor() {
    return {
      name: "WaitForEvent",
      type: "Action",
      group: ["Core"],
      children: 0,
      status: ["success", "running"],
      desc: "\u7B49\u5F85\u4E8B\u4EF6\u89E6\u53D1\u540E\u8FD4\u56DE\u6210\u529F",
      args: [
        {
          name: "event",
          type: "string",
          desc: "\u4E8B\u4EF6\u540D"
        }
      ],
      doc: `
                + \u5F00\u59CB\u6267\u884C\u65F6\u4FA6\u542C Context \u4E0A\u7684 \`\u4E8B\u4EF6\u540D\`\uFF08\`dispatch\` \u65F6\u4E0D\u5E26\u76EE\u6807\uFF09\uFF0C\u4E8B\u4EF6\u89E6\u53D1\u524D\u8FD4\u56DE \`running\`
                + \u4E8B\u4EF6\u89E6\u53D1\u540E\uFF0C\u4E0B\u4E00\u6B21\u6267\u884C\u8FD4\u56DE \`success\`
                + \u88AB\u4E2D\u6B62\u6216\u6253\u65AD\u65F6\u79FB\u9664\u4FA6\u542C
            `
    };
  }
}
_init16 = __decoratorStart(_p);
WaitForEvent = __decorateElement(_init16, 0, "WaitForEvent", _WaitForEvent_decorators, WaitForEvent);
__runInitializers(_init16, 1, WaitForEvent);
_IfElse_decorators = [registerNode];
class IfElse extends (_q = Node) {
  onTick(tree) {
    const children = this.children;
    let i = tree.getState(this) ?? 0;
    if (i === 0) {
      const status2 = children[0].tick(tree);
      if (status2 === "running") {
        tree.setState(this, 0);
        return "running";
      } else if (status2 === "error") {
        return "error";
      }
      i = status2 === "success" ? 1 : 2;
    }
    const status = children[i].tick(tree);
    if (status === "running") {
      tree.setState(this, i);
    }
    return status;
  }
  static get descriptor() {
    return {
      name: "IfElse",
      type: "Composite",
      group: ["Core"],
      children: 3,
      status: ["|success", "|failure", "|running"],
      desc: "\u6839\u636E\u6761\u4EF6\u6267\u884C\u4E24\u4E2A\u5206\u652F\u4E4B\u4E00",
      doc: `
                + \u5FC5\u987B\u6709\u4E09\u4E2A\u5B50\u8282\u70B9\uFF1A\u6761\u4EF6\u3001\u6210\u529F\u5206\u652F\u3001\u5931\u8D25\u5206\u652F
                + \u5148\u6267\u884C\u6761\u4EF6\uFF0C\u8FD4\u56DE \`success\` \u65F6\u6267\u884C\u6210\u529F\u5206\u652F\uFF0C\u8FD4\u56DE \`failure\` \u65F6\u6267\u884C\u5931\u8D25\u5206\u652F
                + \u8FD4\u56DE\u6240\u6267\u884C\u5206\u652F\u7684\u72B6\u6001
                + \u6761\u4EF6\u8FD4\u56DE \`error\` \u65F6\uFF0C\u4E0D\u6267\u884C\u4EFB\u4F55\u5206\u652F\uFF0C\u8FD4\u56DE \`error\`
            `
    };
  }
}
_init17 = __decoratorStart(_q);
IfElse = __decorateElement(_init17, 0, "IfElse", _IfElse_decorators, IfElse);
__runInitializers(_init17, 1, IfElse);
_Parallel_decorators = [registerNode];
class Parallel extends (_r = Node) {
  constructor(context, cfg) {
    super(context, cfg);
    const count = this.args.successCount;
    if (count !== void 0 && (!Number.isInteger(count) || count < 1 || count > this.children.length)) {
      this.throw(`successCount must be in [1, ${this.children.length}]: ${count}`);
    }
  }
  onTick(tree) {
    const children = this.children;
    const successCount = this.args.successCount ?? children.length;
    const failureCount = children.length - successCount;
    const results = tree.getState(this) ?? [];
    let succeeded = 0;
    let failed = 0;
    for (let i = 0; i < children.length; i++) {
      if (results[i] === void 0) {
        const status = children[i].tick(tree);
        if (status === "error") {
          return "error";
        } else if (status !== "running") {
          results[i] = status;
        }
      }
      if (results[i] === "success" && ++succeeded >= successCount) {
        return "success";
      } else if (results[i] === "failure" && ++failed > failureCount) {
        return "failure";
      }
    }
    if (succeeded >= successCount) {
      return "success";
    }
    tree.setState(this, results);
    return "running";
  }
  static get descriptor() {
    return {
      name: "Parallel",
      type: "Composite",
      group: ["Core"],
      status: ["|success", "|failure", "|running"],
      children: -1,
      desc: "\u5E76\u884C\u6267\u884C\u6240\u6709\u5B50\u8282\u70B9\uFF0C\u6309\u6210\u529F\u6570\u91CF\u51B3\u5B9A\u7ED3\u679C",
      args: [
        {
          name: "successCount",
          type: "int?",
          desc: "\u6210\u529F\u6570\u91CF\uFF08\u9ED8\u8BA4\u5168\u90E8\uFF09"
        }
      ],
      doc: `
                + \u6BCF\u6B21\u6267\u884C\u65F6\uFF0C\u4F9D\u6B21\u6267\u884C\u6240\u6709\u8FD8\u6CA1\u7ED3\u675F\u7684\u5B50\u8282\u70B9
                + \u6210\u529F\u7684\u5B50\u8282\u70B9\u8FBE\u5230 \`\u6210\u529F\u6570\u91CF\`\uFF08\u9ED8\u8BA4\u5168\u90E8\u5B50\u8282\u70B9\uFF09\u65F6\uFF0C\u7ACB\u5373\u8FD4\u56DE \`success\`
                + \u5931\u8D25\u7684\u5B50\u8282\u70B9\u591A\u5230\u4E0D\u53EF\u80FD\u8FBE\u5230 \`\u6210\u529F\u6570\u91CF\` \u65F6\uFF0C\u7ACB\u5373\u8FD4\u56DE \`failure\`
                + \u6709\u5B50\u8282\u70B9\u8FD4\u56DE \`error\` \u65F6\uFF0C\u7ACB\u5373\u8FD4\u56DE \`error\`
                + \u8FD4\u56DE\u65F6\u4E2D\u6B62\u5176\u4ED6\u8FD8\u5728\u8FD0\u884C\u7684\u5B50\u8282\u70B9`
    };
  }
}
_init18 = __decoratorStart(_r);
Parallel = __decorateElement(_init18, 0, "Parallel", _Parallel_decorators, Parallel);
__runInitializers(_init18, 1, Parallel);
_Race_decorators = [registerNode];
class Race extends (_s = Node) {
  onTick(tree) {
    const children = this.children;
    const failed = tree.getState(this) ?? [];
    let count = 0;
    for (let i = 0; i < children.length; i++) {
      if (!failed[i]) {
        const status = children[i].tick(tree);
        if (status === "success" || status === "error") {
          return status;
        } else if (status !== "running") {
          failed[i] = true;
        }
      }
      if (failed[i]) {
        count++;
      }
    }
    if (count === children.length) {
      return "failure";
    } else {
      tree.setState(this, failed);
      return "running";
    }
  }
  static get descriptor() {
    return {
      name: "Race",
      type: "Composite",
      group: ["Core"],
      status: ["|success", "&failure", "|running"],
      children: -1,
      desc: "\u5E76\u884C\u6267\u884C\u6240\u6709\u5B50\u8282\u70B9\uFF0C\u4EFB\u4E00\u6210\u529F\u5373\u6210\u529F",
      doc: `
                + \u6BCF\u6B21\u6267\u884C\u65F6\uFF0C\u4F9D\u6B21\u6267\u884C\u6240\u6709\u8FD8\u6CA1\u5931\u8D25\u7684\u5B50\u8282\u70B9
                + \u6709\u5B50\u8282\u70B9\u8FD4\u56DE \`success\` \u65F6\uFF0C\u7ACB\u5373\u8FD4\u56DE \`success\`\uFF0C\u5E76\u4E2D\u6B62\u5176\u4ED6\u8FD8\u5728\u8FD0\u884C\u7684\u5B50\u8282\u70B9
                + \u6240\u6709\u5B50\u8282\u70B9\u90FD\u8FD4\u56DE \`failure\` \u65F6\uFF0C\u8FD4\u56DE \`failure\`
                + \u6709\u5B50\u8282\u70B9\u8FD4\u56DE \`error\` \u65F6\uFF0C\u7ACB\u5373\u8FD4\u56DE \`error\``
    };
  }
}
_init19 = __decoratorStart(_s);
Race = __decorateElement(_init19, 0, "Race", _Race_decorators, Race);
__runInitializers(_init19, 1, Race);
_Selector_decorators = [registerNode];
class Selector extends (_t = Node) {
  onTick(tree) {
    const children = this.children;
    let i = tree.getState(this);
    let conditionsChecked = false;
    if (i === void 0) {
      i = 0;
    } else {
      const k = this._checkPreempt(tree, i);
      if (k !== i) {
        children[i].abort(tree);
        i = k;
        conditionsChecked = true;
      }
    }
    for (; i < children.length; i++) {
      const status = children[i].tick(tree, conditionsChecked);
      conditionsChecked = false;
      if (status === "success") {
        return "success";
      } else if (status === "running") {
        tree.setState(this, i);
        return "running";
      } else if (status === "error") {
        return "error";
      }
    }
    return "failure";
  }
  static get descriptor() {
    return {
      name: "Selector",
      type: "Composite",
      group: ["Core"],
      children: -1,
      preemptive: true,
      desc: "\u4F9D\u6B21\u6267\u884C\u5B50\u8282\u70B9\uFF0C\u76F4\u5230\u6709\u4E00\u4E2A\u6210\u529F",
      status: ["|success", "&failure", "|running"],
      doc: `
                + \u4ECE\u4E0A\u5230\u4E0B\u6267\u884C\u5B50\u8282\u70B9\uFF0C\u6709\u5B50\u8282\u70B9\u8FD4\u56DE \`success\` \u65F6\uFF0C\u7ACB\u5373\u8FD4\u56DE \`success\`
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`failure\` \u65F6\uFF0C\u63A5\u7740\u6267\u884C\u4E0B\u4E00\u4E2A\uFF1B\u5168\u90E8\u8FD4\u56DE \`failure\` \u65F6\uFF0C\u8FD4\u56DE \`failure\`
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`running\` \u65F6\u8FD4\u56DE \`running\`\uFF0C\u4E0B\u6B21\u4ECE\u8FD9\u4E2A\u5B50\u8282\u70B9\u7EE7\u7EED\u6267\u884C
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`error\` \u65F6\uFF0C\u7ACB\u5373\u8FD4\u56DE \`error\`
                + \u62A2\u5360\uFF1A\u5B50\u8282\u70B9\u7684\u6761\u4EF6\u914D\u7F6E\u4E86 \`lower\` \u6216 \`both\` \u65F6\uFF0C\u5B83\u4E0B\u65B9\u7684\u5B50\u8282\u70B9\u8FD0\u884C\u4E2D\uFF0C\u6BCF\u6B21\u6267\u884C\u90FD\u4F1A\u5148\u68C0\u67E5\u5B83\u7684\u6761\u4EF6\uFF0C\u6EE1\u8DB3\u5219\u4E2D\u6B62\u4E0B\u65B9\u7684\u5B50\u8282\u70B9\uFF0C\u8F6C\u800C\u6267\u884C\u5B83`
    };
  }
}
_init20 = __decoratorStart(_t);
Selector = __decorateElement(_init20, 0, "Selector", _Selector_decorators, Selector);
__runInitializers(_init20, 1, Selector);
_Sequence_decorators = [registerNode];
class Sequence extends (_u = Node) {
  onTick(tree) {
    const children = this.children;
    let i = tree.getState(this) ?? 0;
    for (; i < children.length; i++) {
      const status = children[i].tick(tree);
      if (status === "failure" || status === "error") {
        return status;
      } else if (status === "running") {
        tree.setState(this, i);
        return "running";
      }
    }
    return "success";
  }
  static get descriptor() {
    return {
      name: "Sequence",
      type: "Composite",
      group: ["Core"],
      children: -1,
      status: ["&success", "|failure", "|running"],
      desc: "\u4F9D\u6B21\u6267\u884C\u5B50\u8282\u70B9\uFF0C\u76F4\u5230\u6709\u4E00\u4E2A\u5931\u8D25",
      doc: `
                + \u4ECE\u4E0A\u5230\u4E0B\u6267\u884C\u5B50\u8282\u70B9\uFF0C\u6240\u6709\u5B50\u8282\u70B9\u90FD\u8FD4\u56DE \`success\` \u65F6\uFF0C\u8FD4\u56DE \`success\`
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`failure\` \u6216 \`error\` \u65F6\uFF0C\u7ACB\u5373\u8FD4\u56DE\u8BE5\u72B6\u6001\uFF0C\u4E0D\u518D\u6267\u884C\u540E\u9762\u7684\u5B50\u8282\u70B9
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`running\` \u65F6\u8FD4\u56DE \`running\`\uFF0C\u4E0B\u6B21\u4ECE\u8FD9\u4E2A\u5B50\u8282\u70B9\u7EE7\u7EED\u6267\u884C
            `
    };
  }
}
_init21 = __decoratorStart(_u);
Sequence = __decorateElement(_init21, 0, "Sequence", _Sequence_decorators, Sequence);
__runInitializers(_init21, 1, Sequence);
_Switch_decorators = [registerNode];
class Switch extends (_v = Node) {
  constructor(context, cfg) {
    super(context, cfg);
    this.children.forEach((v) => {
      if (v.name !== "Case") {
        this.throw(`only allow Case node`);
      }
    });
  }
  onTick(tree) {
    const children = this.children;
    let step = tree.getState(this) ?? 0;
    for (let i = step >>> 1; i < children.length; i++) {
      const [first, second] = children[i].children;
      if (step % 2 === 0) {
        const status2 = first.tick(tree);
        if (status2 === "running") {
          tree.setState(this, step);
          return "running";
        } else if (status2 === "error") {
          return "error";
        } else if (status2 !== "success") {
          step = i * 2 + 2;
          continue;
        }
        step = i * 2 + 1;
      }
      const status = second.tick(tree);
      if (status === "running") {
        tree.setState(this, step);
      }
      return status;
    }
    return "failure";
  }
  onAbort(tree) {
    const step = tree.getState(this);
    if (step !== void 0) {
      this.children[step >>> 1].children[step % 2].abort(tree);
    }
  }
  static get descriptor() {
    return {
      name: "Switch",
      type: "Composite",
      group: ["Core"],
      children: -1,
      status: ["|success", "|failure", "|running"],
      desc: "\u6267\u884C\u7B2C\u4E00\u4E2A\u6761\u4EF6\u6EE1\u8DB3\u7684 Case \u5206\u652F",
      doc: `
                + \u5B50\u8282\u70B9\u53EA\u80FD\u662F \`Case\`
                + \u6309\u987A\u5E8F\u6267\u884C\u6BCF\u4E2A \`Case\` \u7684\u6761\u4EF6\uFF08\u7B2C\u4E00\u4E2A\u5B50\u8282\u70B9\uFF09\uFF0C\u7B2C\u4E00\u4E2A\u8FD4\u56DE \`success\` \u7684 \`Case\`\uFF0C\u6267\u884C\u5B83\u7684\u5206\u652F\uFF08\u7B2C\u4E8C\u4E2A\u5B50\u8282\u70B9\uFF09\uFF0C\u8FD4\u56DE\u5206\u652F\u7684\u72B6\u6001
                + \u6CA1\u6709\u6761\u4EF6\u8FD4\u56DE \`success\` \u65F6\uFF0C\u8FD4\u56DE \`failure\`
                + \u6761\u4EF6\u8FD4\u56DE \`error\` \u65F6\uFF0C\u7ACB\u5373\u8FD4\u56DE \`error\`
            `
    };
  }
}
_init22 = __decoratorStart(_v);
Switch = __decorateElement(_init22, 0, "Switch", _Switch_decorators, Switch);
__runInitializers(_init22, 1, Switch);
_Case_decorators = [registerNode];
class Case extends (_w = Node) {
  constructor(context, cfg) {
    super(context, cfg);
    if (this.conditions.length > 0) {
      this.warn(`conditions are ignored: Case is never ticked`);
    }
  }
  onTick(tree) {
    throw new Error("tick children by Switch");
  }
  static get descriptor() {
    return {
      name: "Case",
      type: "Composite",
      group: ["Core"],
      children: 2,
      status: ["&success", "|failure", "|running"],
      desc: "Switch \u7684\u4E00\u4E2A\u5206\u652F",
      doc: `
                + \u53EA\u80FD\u653E\u5728 \`Switch\` \u4E0B\uFF0C\u5FC5\u987B\u6709\u4E24\u4E2A\u5B50\u8282\u70B9\uFF1A\u6761\u4EF6\u3001\u5206\u652F
                + \u53EA\u7528\u6765\u628A\u6761\u4EF6\u548C\u5206\u652F\u7EC4\u7EC7\u5728\u4E00\u8D77\uFF0C\u672C\u8EAB\u4E0D\u4F1A\u6267\u884C\uFF0C\u7531 \`Switch\` \u76F4\u63A5\u6267\u884C\u5B83\u7684\u5B50\u8282\u70B9
                + \u6B64\u8282\u70B9\u4E0A\u914D\u7F6E\u7684\u6761\u4EF6\uFF08conditions\uFF09\u4E0D\u4F1A\u751F\u6548
            `
    };
  }
}
_init23 = __decoratorStart(_w);
Case = __decorateElement(_init23, 0, "Case", _Case_decorators, Case);
__runInitializers(_init23, 1, Case);
_Check_decorators = [registerNode];
class Check extends (_x = Node) {
  constructor(context, cfg) {
    super(context, cfg);
    if (typeof this.args.value !== "string" || this.args.value.length === 0) {
      this.throw(`args.value is not a expr string`);
    }
    context.compileCode(this.args.value);
  }
  onTick(tree) {
    let value;
    try {
      value = tree.blackboard.eval(this.args.value);
    } catch (e) {
      this.warn(e instanceof Error ? e.message : String(e));
      return "error";
    }
    return value ? "success" : "failure";
  }
  static get descriptor() {
    return {
      name: "Check",
      type: "Condition",
      group: ["Core"],
      children: 0,
      status: ["success", "failure"],
      desc: "\u8868\u8FBE\u5F0F\u4E3A\u771F\u65F6\u8FD4\u56DE\u6210\u529F",
      args: [{ name: "value", type: "expr", desc: "\u8868\u8FBE\u5F0F" }],
      doc: `
                + \u7528\u9ED1\u677F\u53D8\u91CF\u8BA1\u7B97 \`\u8868\u8FBE\u5F0F\`\uFF0C\u7ED3\u679C\u4E3A\u771F\u65F6\u8FD4\u56DE \`success\`\uFF0C\u5426\u5219\u8FD4\u56DE \`failure\`
                + \u6C42\u503C\u51FA\u9519\u65F6\uFF08\u6BD4\u5982\u5F15\u7528\u4E86\u4E0D\u5B58\u5728\u7684\u53D8\u91CF\uFF09\uFF0C\u8FD4\u56DE \`error\`
            `
    };
  }
}
_init24 = __decoratorStart(_x);
Check = __decorateElement(_init24, 0, "Check", _Check_decorators, Check);
__runInitializers(_init24, 1, Check);
_Includes_decorators = [registerNode];
class Includes extends (_y = Node) {
  onTick(tree, input) {
    const [arr, element] = input;
    if (!Array.isArray(arr)) {
      this.warn(`invalid array: ${arr}`);
      return "error";
    } else if (element === void 0 || element === null) {
      return "failure";
    }
    const index = arr.indexOf(element);
    return index >= 0 ? "success" : "failure";
  }
  static get descriptor() {
    return {
      name: "Includes",
      type: "Condition",
      group: ["Core"],
      children: 0,
      status: ["success", "failure"],
      desc: "\u6570\u7EC4\u5305\u542B\u5143\u7D20\u65F6\u8FD4\u56DE\u6210\u529F",
      input: ["\u6570\u7EC4", "\u5143\u7D20"],
      doc: `
                + \`\u6570\u7EC4\` \u5305\u542B \`\u5143\u7D20\`\uFF08\u6309 \`===\` \u6BD4\u8F83\uFF09\u65F6\u8FD4\u56DE \`success\`\uFF0C\u5426\u5219\u8FD4\u56DE \`failure\`
                + \`\u5143\u7D20\` \u4E3A \`undefined\` \u6216 \`null\` \u65F6\uFF0C\u8FD4\u56DE \`failure\`
                + \`\u6570\u7EC4\` \u4E0D\u662F\u6570\u7EC4\u65F6\uFF0C\u8FD4\u56DE \`error\`
            `
    };
  }
}
_init25 = __decoratorStart(_y);
Includes = __decorateElement(_init25, 0, "Includes", _Includes_decorators, Includes);
__runInitializers(_init25, 1, Includes);
_IsNull_decorators = [registerNode];
class IsNull extends (_z = Node) {
  onTick(tree, input) {
    const [value] = input;
    if (value === void 0 || value === null) {
      return "success";
    } else {
      return "failure";
    }
  }
  static get descriptor() {
    return {
      name: "IsNull",
      type: "Condition",
      group: ["Core"],
      children: 0,
      status: ["success", "failure"],
      desc: "\u53D8\u91CF\u4E3A\u7A7A\u65F6\u8FD4\u56DE\u6210\u529F",
      input: ["\u53D8\u91CF"],
      doc: `
                + \`\u53D8\u91CF\` \u4E3A \`undefined\` \u6216 \`null\` \u65F6\u8FD4\u56DE \`success\`\uFF0C\u5426\u5219\u8FD4\u56DE \`failure\`
            `
    };
  }
}
_init26 = __decoratorStart(_z);
IsNull = __decorateElement(_init26, 0, "IsNull", _IsNull_decorators, IsNull);
__runInitializers(_init26, 1, IsNull);
_NotNull_decorators = [registerNode];
class NotNull extends (_A = Node) {
  onTick(tree, input) {
    const [value] = input;
    if (value === void 0 || value === null) {
      return "failure";
    } else {
      return "success";
    }
  }
  static get descriptor() {
    return {
      name: "NotNull",
      type: "Condition",
      group: ["Core"],
      children: 0,
      status: ["success", "failure"],
      desc: "\u53D8\u91CF\u4E0D\u4E3A\u7A7A\u65F6\u8FD4\u56DE\u6210\u529F",
      input: ["\u53D8\u91CF"],
      doc: `
                + \`\u53D8\u91CF\` \u4E0D\u4E3A \`undefined\` \u548C \`null\` \u65F6\u8FD4\u56DE \`success\`\uFF0C\u5426\u5219\u8FD4\u56DE \`failure\`
            `
    };
  }
}
_init27 = __decoratorStart(_A);
NotNull = __decorateElement(_init27, 0, "NotNull", _NotNull_decorators, NotNull);
__runInitializers(_init27, 1, NotNull);
_AlwaysFailure_decorators = [registerNode];
class AlwaysFailure extends (_B = Node) {
  onTick(tree) {
    const status = this.children[0].tick(tree);
    return status === "running" || status === "error" ? status : "failure";
  }
  static get descriptor() {
    return {
      name: "AlwaysFailure",
      type: "Decorator",
      group: ["Core"],
      children: 1,
      status: ["failure", "|running"],
      desc: "\u5B50\u8282\u70B9\u7ED3\u675F\u540E\u603B\u662F\u8FD4\u56DE\u5931\u8D25",
      doc: `
                + \u53EA\u80FD\u6709\u4E00\u4E2A\u5B50\u8282\u70B9\uFF0C\u591A\u4E2A\u4EC5\u6267\u884C\u7B2C\u4E00\u4E2A
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`success\` \u6216 \`failure\` \u65F6\uFF0C\u90FD\u8FD4\u56DE \`failure\`
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`running\` \u65F6\uFF0C\u8FD4\u56DE \`running\`
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`error\` \u65F6\uFF0C\u8FD4\u56DE \`error\`\uFF1A\u6570\u636E\u4E0D\u53EF\u4FE1\uFF0C\u4E0D\u80FD\u5F53\u6210\u5931\u8D25\uFF1B\u8981\u5FFD\u7565 \`error\`\uFF0C\u5728\u5B50\u8282\u70B9\u5916\u9762\u5148\u5305\u4E00\u5C42 \`ErrorToFailure\`
            `
    };
  }
}
_init28 = __decoratorStart(_B);
AlwaysFailure = __decorateElement(_init28, 0, "AlwaysFailure", _AlwaysFailure_decorators, AlwaysFailure);
__runInitializers(_init28, 1, AlwaysFailure);
_AlwaysRunning_decorators = [registerNode];
class AlwaysRunning extends (_C = Node) {
  onTick(tree) {
    const status = this.children[0].tick(tree);
    return status === "error" ? "error" : "running";
  }
  static get descriptor() {
    return {
      name: "AlwaysRunning",
      type: "Decorator",
      group: ["Core"],
      children: 1,
      status: ["running"],
      desc: "\u603B\u662F\u8FD4\u56DE\u8FD0\u884C\u4E2D",
      doc: `
                + \u53EA\u80FD\u6709\u4E00\u4E2A\u5B50\u8282\u70B9\uFF0C\u591A\u4E2A\u4EC5\u6267\u884C\u7B2C\u4E00\u4E2A
                + \u6BCF\u6B21\u6267\u884C\u90FD\u6267\u884C\u5B50\u8282\u70B9\uFF0C\u5B50\u8282\u70B9\u8FD4\u56DE \`error\` \u65F6\u8FD4\u56DE \`error\`\uFF0C\u5176\u5B83\u60C5\u51B5\u90FD\u8FD4\u56DE \`running\`
            `
    };
  }
}
_init29 = __decoratorStart(_C);
AlwaysRunning = __decorateElement(_init29, 0, "AlwaysRunning", _AlwaysRunning_decorators, AlwaysRunning);
__runInitializers(_init29, 1, AlwaysRunning);
_AlwaysSuccess_decorators = [registerNode];
class AlwaysSuccess extends (_D = Node) {
  onTick(tree) {
    const status = this.children[0].tick(tree);
    return status === "running" || status === "error" ? status : "success";
  }
  static get descriptor() {
    return {
      name: "AlwaysSuccess",
      type: "Decorator",
      group: ["Core"],
      children: 1,
      status: ["success", "|running"],
      desc: "\u5B50\u8282\u70B9\u7ED3\u675F\u540E\u603B\u662F\u8FD4\u56DE\u6210\u529F",
      doc: `
                + \u53EA\u80FD\u6709\u4E00\u4E2A\u5B50\u8282\u70B9\uFF0C\u591A\u4E2A\u4EC5\u6267\u884C\u7B2C\u4E00\u4E2A
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`success\` \u6216 \`failure\` \u65F6\uFF0C\u90FD\u8FD4\u56DE \`success\`
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`running\` \u65F6\uFF0C\u8FD4\u56DE \`running\`
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`error\` \u65F6\uFF0C\u8FD4\u56DE \`error\`\uFF1A\u6570\u636E\u4E0D\u53EF\u4FE1\uFF0C\u4E0D\u80FD\u5F53\u6210\u6210\u529F\uFF1B\u8981\u5FFD\u7565 \`error\`\uFF0C\u5728\u5B50\u8282\u70B9\u5916\u9762\u5148\u5305\u4E00\u5C42 \`ErrorToFailure\`
            `
    };
  }
}
_init30 = __decoratorStart(_D);
AlwaysSuccess = __decorateElement(_init30, 0, "AlwaysSuccess", _AlwaysSuccess_decorators, AlwaysSuccess);
__runInitializers(_init30, 1, AlwaysSuccess);
_Assert_decorators = [registerNode];
class Assert extends (_E = Node) {
  onTick(tree) {
    const status = this.children[0].tick(tree);
    if (status === "failure") {
      this.warn(this.args.message);
      return "error";
    }
    return status;
  }
  static get descriptor() {
    return {
      name: "Assert",
      type: "Decorator",
      group: ["Core"],
      children: 1,
      status: ["success"],
      desc: "\u65AD\u8A00\u5B50\u8282\u70B9\u4E0D\u4F1A\u5931\u8D25\uFF0C\u5931\u8D25\u65F6\u62A5\u9519",
      args: [
        {
          name: "message",
          type: "string",
          desc: "\u5931\u8D25\u65F6\u7684\u63D0\u793A"
        }
      ],
      doc: `
                + \u53EA\u80FD\u6709\u4E00\u4E2A\u5B50\u8282\u70B9\uFF0C\u591A\u4E2A\u4EC5\u6267\u884C\u7B2C\u4E00\u4E2A
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`failure\` \u65F6\uFF0C\u6253\u5370 \`\u5931\u8D25\u65F6\u7684\u63D0\u793A\` \u5E76\u8FD4\u56DE \`error\`
                + \u5176\u4F59\u60C5\u51B5\u8FD4\u56DE\u5B50\u8282\u70B9\u7684\u72B6\u6001
            `
    };
  }
}
_init31 = __decoratorStart(_E);
Assert = __decorateElement(_init31, 0, "Assert", _Assert_decorators, Assert);
__runInitializers(_init31, 1, Assert);
_Delay_decorators = [registerNode];
class Delay extends (_F = Node) {
  onTick(tree, input) {
    const args = this.args;
    const delay = this._checkOneof(input, 0, args.delay, 0);
    const blackboard = tree.blackboard;
    const keys = args.cacheVars ?? [];
    const cacheArgs = keys.map((key) => blackboard.get(key));
    tree.context.delay(
      delay,
      // the callback runs in the scope where it is registered, even if the scope has ended
      tree.bindCallback(() => {
        const owned = keys.map((key) => blackboard.hasOwn(key));
        const cacheOldArgs = keys.map((key) => blackboard.get(key));
        keys.forEach((key, i) => blackboard.set(key, cacheArgs[i]));
        tree.__tickInCallback(this.children[0]);
        keys.forEach((key, i) => {
          if (owned[i]) {
            blackboard.set(key, cacheOldArgs[i]);
          } else {
            blackboard.unset(key);
          }
        });
      }),
      tree
    );
    return "success";
  }
  static get descriptor() {
    return {
      name: "Delay",
      type: "Decorator",
      group: ["Core"],
      children: 1,
      status: ["success"],
      deferred: true,
      desc: "\u5EF6\u65F6\u6267\u884C\u5B50\u8282\u70B9\uFF0C\u81EA\u8EAB\u7ACB\u5373\u8FD4\u56DE\u6210\u529F",
      input: ["\u5EF6\u65F6\u65F6\u95F4?"],
      args: [
        {
          name: "delay",
          type: "float?",
          desc: "\u5EF6\u65F6\u65F6\u95F4",
          oneof: "\u5EF6\u65F6\u65F6\u95F4"
        },
        {
          name: "cacheVars",
          type: "string[]?",
          desc: "\u6682\u5B58\u7684\u53D8\u91CF"
        }
      ],
      doc: `
                + \u6CE8\u518C\u4E00\u4E2A\u5B9A\u65F6\u5668\u540E\u7ACB\u5373\u8FD4\u56DE \`success\`\uFF0C\u5EF6\u65F6\u5230\u4E86\u518D\u6267\u884C\u7B2C\u4E00\u4E2A\u5B50\u8282\u70B9\uFF0C\u591A\u4E2A\u4EC5\u6267\u884C\u7B2C\u4E00\u4E2A
                + \`\u6682\u5B58\u7684\u53D8\u91CF\`\uFF1A\u6CE8\u518C\u65F6\u8BB0\u4E0B\u8FD9\u4E9B\u53D8\u91CF\u7684\u503C\uFF0C\u6267\u884C\u5B50\u8282\u70B9\u65F6\u4E34\u65F6\u6362\u56DE\u8FD9\u4E9B\u503C\uFF0C\u6267\u884C\u5B8C\u518D\u6062\u590D
                + \u5982\u679C\u5B50\u8282\u70B9\u8FD4\u56DE \`running\`\uFF0C\u4F1A\u88AB\u4E2D\u6B62
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`error\` \u6216\u629B\u5F02\u5E38\u65F6\u53EA\u6253\u5370\u65E5\u5FD7\uFF0C\u4E0D\u5F71\u54CD\u884C\u4E3A\u6811\u6B63\u5728\u8FD0\u884C\u7684\u5206\u652F
                + \u56DE\u8C03\u5728\u6CE8\u518C\u65F6\u6240\u5728\u7684\u4F5C\u7528\u57DF\u4E2D\u6267\u884C\uFF1A\u653E\u5728 \`Scope\` \u6216\u6761\u4EF6\u6811\u91CC\u65F6\uFF0C\u56DE\u8C03\u91CC\u5199\u7684\u53D8\u91CF\u53EA\u7559\u5728\u90A3\u4E2A\u4F5C\u7528\u57DF\u91CC\uFF0C\`Scope\` \u7ED3\u675F\u540E\u4E5F\u4E0D\u4F1A\u5199\u56DE\u5916\u5C42\uFF1B\u8981\u4FEE\u6539\u5916\u5C42\u53D8\u91CF\uFF0C\u628A\u5B83\u653E\u5728 \`Scope\` \u5916\u9762
                + \u4E0D\u80FD\u653E\u5728\u6761\u4EF6\u6811\u91CC\uFF0C\u52A0\u8F7D\u65F6\u62A5\u9519\uFF1A\u6761\u4EF6\u53EF\u80FD\u88AB\u53CD\u590D\u6C42\u503C\uFF0C\u6BCF\u6B21\u90FD\u4F1A\u591A\u6CE8\u518C\u4E00\u6B21
                + \u5B9A\u65F6\u5668\u5C5E\u4E8E\u6574\u68F5\u6811\uFF0C\u6240\u5728\u5206\u652F\u88AB\u4E2D\u6B62\u6216\u6253\u65AD\u540E\u4ECD\u4F1A\u89E6\u53D1\uFF0C\u53EA\u6709\u6E05\u7406\u884C\u4E3A\u6811\u65F6\u624D\u4F1A\u79FB\u9664`
    };
  }
}
_init32 = __decoratorStart(_F);
Delay = __decorateElement(_init32, 0, "Delay", _Delay_decorators, Delay);
__runInitializers(_init32, 1, Delay);
_ErrorToFailure_decorators = [registerNode];
class ErrorToFailure extends (_G = Node) {
  onTick(tree) {
    const status = this.children[0].tick(tree);
    return status === "error" ? "failure" : status;
  }
  static get descriptor() {
    return {
      name: "ErrorToFailure",
      type: "Decorator",
      group: ["Core"],
      children: 1,
      status: ["|success", "|failure", "|running"],
      desc: "\u628A\u5B50\u8282\u70B9\u7684\u9519\u8BEF\u5F53\u6210\u5931\u8D25",
      doc: `
                + \u53EA\u80FD\u6709\u4E00\u4E2A\u5B50\u8282\u70B9\uFF0C\u591A\u4E2A\u4EC5\u6267\u884C\u7B2C\u4E00\u4E2A
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`error\` \u65F6\uFF0C\u8FD4\u56DE \`failure\`\uFF0C\u7236\u8282\u70B9\u53EF\u4EE5\u63A5\u7740\u6267\u884C\u5176\u5B83\u5206\u652F
                + \u5176\u4F59\u60C5\u51B5\u8FD4\u56DE\u5B50\u8282\u70B9\u7684\u72B6\u6001
                + \u4E0D\u5904\u7406\u5F02\u5E38\uFF1A\u5B50\u6811\u91CC\u629B\u5F02\u5E38\u65F6\uFF0C\u4ECD\u7136\u4E2D\u65AD\u6574\u68F5\u6811
            `
    };
  }
}
_init33 = __decoratorStart(_G);
ErrorToFailure = __decorateElement(_init33, 0, "ErrorToFailure", _ErrorToFailure_decorators, ErrorToFailure);
__runInitializers(_init33, 1, ErrorToFailure);
_Filter_decorators = [registerNode];
class Filter extends (_H = Node) {
  onTick(tree, input, output) {
    const [arr] = input;
    if (!(arr instanceof Array)) {
      this.warn(`invalid array: ${arr}`);
      return "error";
    }
    if (arr.length === 0) {
      return "failure";
    }
    const last = tree.getState(this);
    let i = last ? last[0] : 0;
    const newArr = last ? last[1] : [];
    const filter = this.children[0];
    for (; i < arr.length; i++) {
      tree.blackboard.set(this.cfg.output[0], arr[i]);
      const status = filter.tick(tree);
      if (status === "running") {
        tree.setState(this, [i, newArr]);
        return "running";
      } else if (status === "error") {
        return "error";
      } else if (status === "success") {
        newArr.push(arr[i]);
      }
    }
    output.push(void 0, newArr);
    return newArr.length === 0 ? "failure" : "success";
  }
  static get descriptor() {
    return {
      name: "Filter",
      type: "Decorator",
      group: ["Core"],
      children: 1,
      status: ["success", "failure", "|running"],
      desc: "\u7B5B\u9009\u51FA\u5B50\u8282\u70B9\u8FD4\u56DE\u6210\u529F\u7684\u5143\u7D20",
      input: ["\u6570\u7EC4"],
      output: ["\u5F53\u524D\u5143\u7D20", "\u65B0\u6570\u7EC4"],
      doc: `
                + \u53EA\u80FD\u6709\u4E00\u4E2A\u5B50\u8282\u70B9\uFF0C\u591A\u4E2A\u4EC5\u6267\u884C\u7B2C\u4E00\u4E2A
                + \u904D\u5386 \`\u6570\u7EC4\`\uFF0C\u628A\u6BCF\u4E2A\u5143\u7D20\u5199\u5165 \`\u5F53\u524D\u5143\u7D20\` \u540E\u6267\u884C\u5B50\u8282\u70B9\uFF0C\u5B50\u8282\u70B9\u8FD4\u56DE \`success\` \u7684\u5143\u7D20\u653E\u5165 \`\u65B0\u6570\u7EC4\`
                + \`\u65B0\u6570\u7EC4\` \u4E0D\u4E3A\u7A7A\u65F6\u8FD4\u56DE \`success\`\uFF1B\u4E3A\u7A7A\uFF0C\u6216\u8005\u8F93\u5165\u6570\u7EC4\u4E3A\u7A7A\u65F6\uFF0C\u8FD4\u56DE \`failure\`
                + \u8F93\u5165\u4E0D\u662F\u6570\u7EC4\uFF0C\u6216\u8005\u5B50\u8282\u70B9\u8FD4\u56DE \`error\` \u65F6\uFF0C\u8FD4\u56DE \`error\`
            `
    };
  }
}
_init34 = __decoratorStart(_H);
Filter = __decorateElement(_init34, 0, "Filter", _Filter_decorators, Filter);
__runInitializers(_init34, 1, Filter);
_Foreach_decorators = [registerNode];
class Foreach extends (_I = Node) {
  onTick(tree, input) {
    const [arr] = input;
    if (!Array.isArray(arr)) {
      this.warn(`invalid array: ${arr}`);
      return "error";
    }
    const [varname, idx] = this.cfg.output;
    let i = tree.getState(this) ?? 0;
    for (; i < arr.length; i++) {
      tree.blackboard.set(varname, arr[i]);
      if (idx) {
        tree.blackboard.set(idx, i);
      }
      const status = this.children[0].tick(tree);
      if (status === "running") {
        tree.setState(this, i);
        return "running";
      } else if (status === "failure" || status === "error") {
        return status;
      }
    }
    return "success";
  }
  static get descriptor() {
    return {
      name: "ForEach",
      type: "Decorator",
      group: ["Core"],
      children: 1,
      status: ["success", "|running", "|failure"],
      desc: "\u904D\u5386\u6570\u7EC4\uFF0C\u5BF9\u6BCF\u4E2A\u5143\u7D20\u6267\u884C\u5B50\u8282\u70B9",
      input: ["\u6570\u7EC4"],
      output: ["\u5F53\u524D\u5143\u7D20", "\u7D22\u5F15?"],
      doc: `
                + \u53EA\u80FD\u6709\u4E00\u4E2A\u5B50\u8282\u70B9\uFF0C\u591A\u4E2A\u4EC5\u6267\u884C\u7B2C\u4E00\u4E2A
                + \u904D\u5386 \`\u6570\u7EC4\`\uFF0C\u628A\u6BCF\u4E2A\u5143\u7D20\u5199\u5165 \`\u5F53\u524D\u5143\u7D20\`\u3001\u4E0B\u6807\u5199\u5165 \`\u7D22\u5F15\` \u540E\u6267\u884C\u5B50\u8282\u70B9
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`failure\` \u6216 \`error\` \u65F6\uFF0C\u9000\u51FA\u904D\u5386\u5E76\u8FD4\u56DE\u8BE5\u72B6\u6001
                + \u6240\u6709\u5143\u7D20\u90FD\u6267\u884C\u6210\u529F\u540E\uFF08\u5305\u62EC\u7A7A\u6570\u7EC4\uFF09\uFF0C\u8FD4\u56DE \`success\`
                + \u8F93\u5165\u4E0D\u662F\u6570\u7EC4\u65F6\uFF0C\u8FD4\u56DE \`error\``
    };
  }
}
_init35 = __decoratorStart(_I);
Foreach = __decorateElement(_init35, 0, "Foreach", _Foreach_decorators, Foreach);
__runInitializers(_init35, 1, Foreach);
_Invert_decorators = [registerNode];
class Invert extends (_J = Node) {
  onTick(tree) {
    const status = this.children[0].tick(tree);
    if (status === "running" || status === "error") {
      return status;
    }
    return status === "failure" ? "success" : "failure";
  }
  static get descriptor() {
    return {
      name: "Invert",
      type: "Decorator",
      group: ["Core"],
      children: 1,
      status: ["!success", "!failure", "|running"],
      desc: "\u53CD\u8F6C\u5B50\u8282\u70B9\u7684\u6210\u529F\u548C\u5931\u8D25",
      doc: `
                + \u53EA\u80FD\u6709\u4E00\u4E2A\u5B50\u8282\u70B9\uFF0C\u591A\u4E2A\u4EC5\u6267\u884C\u7B2C\u4E00\u4E2A
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`success\` \u65F6\u8FD4\u56DE \`failure\`\uFF0C\u8FD4\u56DE \`failure\` \u65F6\u8FD4\u56DE \`success\`
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`running\` \u6216 \`error\` \u65F6\u539F\u6837\u8FD4\u56DE\uFF0C\`error\` \u4E0D\u4F1A\u88AB\u53CD\u8F6C
            `
    };
  }
}
_init36 = __decoratorStart(_J);
Invert = __decorateElement(_init36, 0, "Invert", _Invert_decorators, Invert);
__runInitializers(_init36, 1, Invert);
const builtinEventOptions = [
  {
    name: "\u884C\u4E3A\u6811\u88AB\u4E2D\u65AD",
    value: "treeInterrupted"
    /* TreeEvent.INTERRUPTED */
  },
  {
    name: "\u884C\u4E3A\u6811\u6267\u884C\u5B8C\u6210\u540E",
    value: "treeTicked"
    /* TreeEvent.TICKED */
  },
  {
    name: "\u884C\u4E3A\u6811\u88AB\u6E05\u7406",
    value: "treeCleaned"
    /* TreeEvent.CLEANED */
  }
];
_Listen_decorators = [registerNode];
class Listen extends (_K = Node) {
  _isBuiltinEvent(event) {
    return !!builtinEventOptions.find((e) => e.value === event);
  }
  _processOutput(tree, eventTarget, ...eventArgs) {
    const [eventTargetKey] = this.cfg.output;
    if (eventTargetKey) {
      tree.blackboard.set(eventTargetKey, eventTarget);
    }
    for (let i = 1; i < this.cfg.output.length; i++) {
      const key = this.cfg.output[i];
      if (key) {
        tree.blackboard.set(key, eventArgs[i - 1]);
      }
    }
  }
  onTick(tree, input) {
    let [target] = input;
    const args = this.args;
    const lifecycle = this._isBuiltinEvent(args.event);
    if (lifecycle) {
      if (target !== void 0) {
        this.warn(`invalid target ${target} for builtin event ${args.event}`);
      }
      target = tree;
    }
    const callback = (eventTarget) => {
      return tree.bindCallback((...eventArgs) => {
        if (!lifecycle && tree.__tearingDown) {
          if (tree.debug) {
            this.warn(`event '${args.event}' skipped: the tree is being interrupted or cleared`);
          }
          return;
        }
        this._processOutput(tree, eventTarget, ...eventArgs);
        tree.__tickInCallback(this.children[0], void 0, lifecycle);
      });
    };
    if (target !== void 0) {
      if (target instanceof Array) {
        target.forEach((v) => {
          tree.context.on(args.event, v, callback(v), tree);
        });
      } else {
        tree.context.on(args.event, target, callback(target), tree);
      }
    } else {
      tree.context.on(args.event, callback(void 0), tree);
    }
    return "success";
  }
  static get descriptor() {
    return {
      name: "Listen",
      type: "Decorator",
      group: ["Core"],
      children: 1,
      status: ["success"],
      deferred: true,
      desc: "\u4FA6\u542C\u4E8B\u4EF6\uFF0C\u89E6\u53D1\u65F6\u6267\u884C\u5B50\u8282\u70B9",
      input: ["\u76EE\u6807\u5BF9\u8C61?"],
      output: ["\u4E8B\u4EF6\u76EE\u6807?", "\u4E8B\u4EF6\u53C2\u6570..."],
      args: [
        {
          name: "event",
          type: "string",
          desc: "\u4E8B\u4EF6\u540D",
          options: [
            {
              source: builtinEventOptions.slice()
            }
          ]
        }
      ],
      doc: `
                + \u6CE8\u518C\u4FA6\u542C\u540E\u7ACB\u5373\u8FD4\u56DE \`success\`\uFF0C\u4E8B\u4EF6\u89E6\u53D1\u65F6\u6267\u884C\u7B2C\u4E00\u4E2A\u5B50\u8282\u70B9\uFF0C\u591A\u4E2A\u4EC5\u6267\u884C\u7B2C\u4E00\u4E2A
                + \u914D\u7F6E\u4E86 \`\u76EE\u6807\u5BF9\u8C61\`\uFF08\u4E00\u4E2A\u6216\u6570\u7EC4\uFF09\u65F6\u4FA6\u542C\u8FD9\u4E9B\u76EE\u6807\u4E0A\u7684\u4E8B\u4EF6\uFF0C\u5426\u5219\u4FA6\u542C Context \u4E0A\u7684\u4E8B\u4EF6\uFF08\`dispatch\` \u65F6\u4E0D\u5E26\u76EE\u6807\uFF09\uFF1B\u5185\u7F6E\u7684\u884C\u4E3A\u6811\u4E8B\u4EF6\u56FA\u5B9A\u4FA6\u542C\u672C\u6811\uFF0C\u4E0D\u9700\u8981 \`\u76EE\u6807\u5BF9\u8C61\`
                + \u4E8B\u4EF6\u89E6\u53D1\u65F6\uFF0C\u628A\u4E8B\u4EF6\u76EE\u6807\u5199\u5165 \`\u4E8B\u4EF6\u76EE\u6807\`\uFF0C\u4E8B\u4EF6\u53C2\u6570\u4F9D\u6B21\u5199\u5165 \`\u4E8B\u4EF6\u53C2\u6570...\`
                + \u5185\u7F6E\u7684\u884C\u4E3A\u6811\u4E8B\u4EF6\u4E2D\uFF0C\u53EA\u6709 \`\u884C\u4E3A\u6811\u6267\u884C\u5B8C\u6210\u540E\`\uFF08\`treeTicked\`\uFF09\u5E26\u4E8B\u4EF6\u53C2\u6570\uFF1A\u7B2C\u4E00\u4E2A\u53C2\u6570\u662F\u8FD9\u4E00\u8F6E\u7684\u7ED3\u679C\uFF0C\`success\`\u3001\`failure\` \u6216 \`error\`\uFF0C\u53EF\u4EE5\u5199\u5165 \`\u4E8B\u4EF6\u53C2\u6570...\` \u7684\u7B2C\u4E00\u4E2A\u53D8\u91CF\uFF0C\u518D\u7528\u6761\u4EF6\u8282\u70B9\u5224\u65AD\uFF1B\`\u884C\u4E3A\u6811\u88AB\u4E2D\u65AD\`\u3001\`\u884C\u4E3A\u6811\u88AB\u6E05\u7406\` \u6CA1\u6709\u4E8B\u4EF6\u53C2\u6570
                + \u5982\u679C\u5B50\u8282\u70B9\u8FD4\u56DE \`running\`\uFF0C\u4F1A\u88AB\u4E2D\u6B62
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`error\` \u6216\u629B\u5F02\u5E38\u65F6\u53EA\u6253\u5370\u65E5\u5FD7\uFF0C\u4E0D\u5F71\u54CD\u884C\u4E3A\u6811\u6B63\u5728\u8FD0\u884C\u7684\u5206\u652F
                + \u6BCF\u6B21\u6267\u884C\u90FD\u4F1A\u6CE8\u518C\u4E00\u6B21\u4FA6\u542C\uFF0C\u901A\u5E38\u653E\u5728 \`Once\` \u4E0B\u4F7F\u7528
                + \u4E0D\u80FD\u653E\u5728\u6761\u4EF6\u6811\u91CC\uFF0C\u52A0\u8F7D\u65F6\u62A5\u9519\uFF1A\u6761\u4EF6\u53EF\u80FD\u88AB\u53CD\u590D\u6C42\u503C\uFF0C\u6BCF\u6B21\u90FD\u4F1A\u591A\u6CE8\u518C\u4E00\u6B21
                + \u56DE\u8C03\u5728\u6CE8\u518C\u65F6\u6240\u5728\u7684\u4F5C\u7528\u57DF\u4E2D\u6267\u884C\uFF1A\u653E\u5728 \`Scope\` \u6216\u6761\u4EF6\u6811\u91CC\u65F6\uFF0C\u56DE\u8C03\u91CC\u5199\u7684\u53D8\u91CF\u53EA\u7559\u5728\u90A3\u4E2A\u4F5C\u7528\u57DF\u91CC\uFF0C\`Scope\` \u7ED3\u675F\u540E\u4E5F\u4E0D\u4F1A\u5199\u56DE\u5916\u5C42\uFF1B\u8981\u4FEE\u6539\u5916\u5C42\u53D8\u91CF\uFF0C\u628A\u5B83\u653E\u5728 \`Scope\` \u5916\u9762
                + \u4FA6\u542C\u5C5E\u4E8E\u6574\u68F5\u6811\uFF0C\u6240\u5728\u5206\u652F\u88AB\u4E2D\u6B62\u6216\u6253\u65AD\u540E\u4ECD\u7136\u6709\u6548\uFF0C\u53EA\u6709\u6E05\u7406\u884C\u4E3A\u6811\u65F6\u624D\u4F1A\u79FB\u9664`
    };
  }
}
_init37 = __decoratorStart(_K);
Listen = __decorateElement(_init37, 0, "Listen", _Listen_decorators, Listen);
__runInitializers(_init37, 1, Listen);
_Once_decorators = [registerNode];
class Once extends (_L = Node) {
  _onceKey;
  constructor(context, cfg) {
    super(context, cfg);
    this._onceKey = Blackboard.makePrivateVar(this, "ONCE");
  }
  onTick(tree) {
    const onceKey = this._onceKey;
    if (tree.blackboard.get(onceKey) === true) {
      return "failure";
    }
    const status = this.children[0].tick(tree);
    if (status === "running" || status === "error") {
      return status;
    }
    tree.blackboard.set(onceKey, true);
    return "success";
  }
  static get descriptor() {
    return {
      name: "Once",
      type: "Decorator",
      group: ["Core"],
      children: 1,
      status: ["success", "failure", "|running"],
      desc: "\u5B50\u8282\u70B9\u53EA\u6267\u884C\u4E00\u6B21",
      doc: `
                + \u53EA\u80FD\u6709\u4E00\u4E2A\u5B50\u8282\u70B9\uFF0C\u591A\u4E2A\u4EC5\u6267\u884C\u7B2C\u4E00\u4E2A
                + \u5B50\u8282\u70B9\u7B2C\u4E00\u6B21\u6267\u884C\u7ED3\u675F\u65F6\uFF08\u4E0D\u8BBA \`success\` \u8FD8\u662F \`failure\`\uFF09\u8FD4\u56DE \`success\`\uFF0C\u4E4B\u540E\u4E0D\u518D\u6267\u884C\u5B50\u8282\u70B9\uFF0C\u603B\u662F\u8FD4\u56DE \`failure\`
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`running\` \u65F6\u8FD4\u56DE \`running\`
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`error\` \u65F6\u8FD4\u56DE \`error\`\uFF0C\u4E0D\u7B97\u6267\u884C\u8FC7\uFF0C\u4E0B\u6B21\u8FD8\u4F1A\u6267\u884C
                + \u6267\u884C\u8BB0\u5F55\u4FDD\u5B58\u5728\u884C\u4E3A\u6811\u5B9E\u4F8B\u4E0A\uFF0C\u6E05\u7406\u884C\u4E3A\u6811\u540E\u91CD\u7F6E`
    };
  }
}
_init38 = __decoratorStart(_L);
Once = __decorateElement(_init38, 0, "Once", _Once_decorators, Once);
__runInitializers(_init38, 1, Once);
_Repeat_decorators = [registerNode];
class Repeat extends (_M = Node) {
  onTick(tree, input) {
    const count = this._checkOneof(input, 0, this.args.count, Number.MAX_SAFE_INTEGER);
    let i = tree.getState(this) ?? 0;
    for (; i < count; i++) {
      const status = this.children[0].tick(tree);
      if (status === "running") {
        tree.setState(this, i);
        return "running";
      } else if (status === "failure" || status === "error") {
        return status;
      }
    }
    return "success";
  }
  static get descriptor() {
    return {
      name: "Repeat",
      type: "Decorator",
      group: ["Core"],
      children: 1,
      status: ["success", "|running", "|failure"],
      desc: "\u91CD\u590D\u6267\u884C\u5B50\u8282\u70B9\u6307\u5B9A\u6B21\u6570",
      input: ["\u5FAA\u73AF\u6B21\u6570?"],
      args: [
        {
          name: "count",
          type: "int?",
          desc: "\u5FAA\u73AF\u6B21\u6570",
          oneof: "\u5FAA\u73AF\u6B21\u6570"
        }
      ],
      doc: `
                + \u53EA\u80FD\u6709\u4E00\u4E2A\u5B50\u8282\u70B9\uFF0C\u591A\u4E2A\u4EC5\u6267\u884C\u7B2C\u4E00\u4E2A
                + \u91CD\u590D\u6267\u884C\u5B50\u8282\u70B9 \`\u5FAA\u73AF\u6B21\u6570\` \u6B21\uFF0C\u90FD\u6210\u529F\u540E\u8FD4\u56DE \`success\`\uFF1B\u6CA1\u6709\u914D\u7F6E\u6B21\u6570\u65F6\u4E00\u76F4\u5FAA\u73AF
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`failure\` \u6216 \`error\` \u65F6\uFF0C\u9000\u51FA\u5FAA\u73AF\u5E76\u8FD4\u56DE\u8BE5\u72B6\u6001
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`running\` \u65F6\u8FD4\u56DE \`running\`\uFF0C\u4E0B\u6B21\u7EE7\u7EED\u8FD9\u4E00\u8F6E
            `
    };
  }
}
_init39 = __decoratorStart(_M);
Repeat = __decorateElement(_init39, 0, "Repeat", _Repeat_decorators, Repeat);
__runInitializers(_init39, 1, Repeat);
_RetryUntilFailure_decorators = [registerNode];
class RetryUntilFailure extends (_N = Node) {
  onTick(tree, input) {
    const child = this.children[0];
    const maxTryTimes = this._checkOneof(input, 0, this.args.count, Number.MAX_SAFE_INTEGER);
    let count = tree.getState(this);
    const resumed = count !== void 0 && tree.isRunning(child);
    if (count === void 0) {
      count = 1;
    } else if (!resumed) {
      if (count >= maxTryTimes) {
        return "failure";
      }
      count++;
    }
    let status = child.tick(tree);
    if (resumed && status === "success") {
      if (count >= maxTryTimes) {
        return "failure";
      }
      count++;
      status = child.tick(tree);
    }
    if (status === "failure") {
      return "success";
    } else if (status === "error") {
      return "error";
    } else {
      tree.setState(this, count);
      return "running";
    }
  }
  static get descriptor() {
    return {
      name: "RetryUntilFailure",
      type: "Decorator",
      group: ["Core"],
      children: 1,
      status: ["!success", "failure", "running"],
      desc: "\u91CD\u8BD5\u5B50\u8282\u70B9\uFF0C\u76F4\u5230\u5B83\u8FD4\u56DE\u5931\u8D25",
      input: ["\u6700\u5927\u5C1D\u8BD5\u6B21\u6570?"],
      args: [
        {
          name: "count",
          type: "int?",
          desc: "\u6700\u5927\u5C1D\u8BD5\u6B21\u6570",
          oneof: "\u6700\u5927\u5C1D\u8BD5\u6B21\u6570"
        }
      ],
      doc: `
                + \u53EA\u80FD\u6709\u4E00\u4E2A\u5B50\u8282\u70B9\uFF0C\u591A\u4E2A\u4EC5\u6267\u884C\u7B2C\u4E00\u4E2A
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`failure\` \u65F6\uFF0C\u8FD4\u56DE \`success\`
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`success\` \u65F6\uFF0C\u4E0B\u6B21\u6267\u884C\u518D\u8BD5\u4E00\u6B21\uFF0C\u671F\u95F4\u8FD4\u56DE \`running\`
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`error\` \u65F6\uFF0C\u8FD4\u56DE \`error\`\uFF0C\u4E0D\u518D\u91CD\u8BD5
                + \u5C1D\u8BD5\u4E86 \`\u6700\u5927\u5C1D\u8BD5\u6B21\u6570\` \u6B21\u5B50\u8282\u70B9\u4ECD\u7136\u6CA1\u6709\u8FD4\u56DE \`failure\` \u65F6\uFF0C\u8FD4\u56DE \`failure\`\uFF1B\u6CA1\u6709\u914D\u7F6E\u65F6\u4E0D\u9650\u6B21\u6570`
    };
  }
}
_init40 = __decoratorStart(_N);
RetryUntilFailure = __decorateElement(_init40, 0, "RetryUntilFailure", _RetryUntilFailure_decorators, RetryUntilFailure);
__runInitializers(_init40, 1, RetryUntilFailure);
_RetryUntilSuccess_decorators = [registerNode];
class RetryUntilSuccess extends (_O = Node) {
  onTick(tree, input) {
    const child = this.children[0];
    const maxTryTimes = this._checkOneof(input, 0, this.args.count, Number.MAX_SAFE_INTEGER);
    let count = tree.getState(this);
    const resumed = count !== void 0 && tree.isRunning(child);
    if (count === void 0) {
      count = 1;
    } else if (!resumed) {
      if (count >= maxTryTimes) {
        return "failure";
      }
      count++;
    }
    let status = child.tick(tree);
    if (resumed && status === "failure") {
      if (count >= maxTryTimes) {
        return "failure";
      }
      count++;
      status = child.tick(tree);
    }
    if (status === "success") {
      return "success";
    } else if (status === "error") {
      return "error";
    } else {
      tree.setState(this, count);
      return "running";
    }
  }
  static get descriptor() {
    return {
      name: "RetryUntilSuccess",
      type: "Decorator",
      group: ["Core"],
      children: 1,
      status: ["|success", "failure", "running"],
      desc: "\u91CD\u8BD5\u5B50\u8282\u70B9\uFF0C\u76F4\u5230\u5B83\u8FD4\u56DE\u6210\u529F",
      input: ["\u6700\u5927\u5C1D\u8BD5\u6B21\u6570?"],
      args: [
        {
          name: "count",
          type: "int?",
          desc: "\u6700\u5927\u5C1D\u8BD5\u6B21\u6570",
          oneof: "\u6700\u5927\u5C1D\u8BD5\u6B21\u6570"
        }
      ],
      doc: `
                + \u53EA\u80FD\u6709\u4E00\u4E2A\u5B50\u8282\u70B9\uFF0C\u591A\u4E2A\u4EC5\u6267\u884C\u7B2C\u4E00\u4E2A
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`success\` \u65F6\uFF0C\u8FD4\u56DE \`success\`
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`failure\` \u65F6\uFF0C\u4E0B\u6B21\u6267\u884C\u518D\u8BD5\u4E00\u6B21\uFF0C\u671F\u95F4\u8FD4\u56DE \`running\`
                + \u5B50\u8282\u70B9\u8FD4\u56DE \`error\` \u65F6\uFF0C\u8FD4\u56DE \`error\`\uFF0C\u4E0D\u518D\u91CD\u8BD5
                + \u5C1D\u8BD5\u4E86 \`\u6700\u5927\u5C1D\u8BD5\u6B21\u6570\` \u6B21\u5B50\u8282\u70B9\u4ECD\u7136\u6CA1\u6709\u8FD4\u56DE \`success\` \u65F6\uFF0C\u8FD4\u56DE \`failure\`\uFF1B\u6CA1\u6709\u914D\u7F6E\u65F6\u4E0D\u9650\u6B21\u6570`
    };
  }
}
_init41 = __decoratorStart(_O);
RetryUntilSuccess = __decorateElement(_init41, 0, "RetryUntilSuccess", _RetryUntilSuccess_decorators, RetryUntilSuccess);
__runInitializers(_init41, 1, RetryUntilSuccess);
_Scope_decorators = [registerNode];
class Scope extends (_P = Node) {
  get __isScope() {
    return true;
  }
  onTick(tree, _input, output) {
    const scope = tree.getState(this) ?? tree.blackboard.fork();
    const outer = tree.__swapScope(scope);
    let status;
    try {
      status = this.children[0].tick(tree);
    } finally {
      tree.__swapScope(outer);
    }
    if (status === "running") {
      tree.setState(this, scope);
    } else {
      const keys = this.cfg.output;
      const success = status === "success";
      for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        output[i] = success && scope.hasOwn(key) ? scope.get(key) : SKIP;
      }
    }
    return status;
  }
  static get descriptor() {
    return {
      name: "Scope",
      type: "Decorator",
      group: ["Core"],
      children: 1,
      status: ["|success", "|failure", "|running"],
      desc: "\u5728\u72EC\u7ACB\u4F5C\u7528\u57DF\u4E2D\u6267\u884C\u5B50\u8282\u70B9",
      output: ["\u5BFC\u51FA\u53D8\u91CF..."],
      doc: `
                + \u5B50\u8282\u70B9\u5728\u72EC\u7ACB\u7684\u4F5C\u7528\u57DF\u4E2D\u6267\u884C\uFF0C\u53EF\u4EE5\u8BFB\u53D6\u5916\u5C42\u53D8\u91CF
                + \u5B50\u8282\u70B9\u7684\u5199\u5165\u53EA\u5F71\u54CD\u4F5C\u7528\u57DF\u5185\uFF0C\u5199\u5916\u5C42\u5DF2\u6709\u7684\u53D8\u91CF\u4E5F\u53EA\u662F\u5728\u4F5C\u7528\u57DF\u5185\u751F\u6210\u540C\u540D\u53D8\u91CF\uFF0C\u5916\u5C42\u4E0D\u53D8
                + \u8981\u4FEE\u6539\u5916\u5C42\u53D8\u91CF\uFF0C\u628A\u5B83\u5217\u5728 \`\u5BFC\u51FA\u53D8\u91CF\` \u4E2D\uFF0C\u6210\u529F\u65F6\u5199\u56DE\u5916\u5C42\uFF0C\u5931\u8D25\u3001\`error\` \u548C\u88AB\u4E2D\u65AD\u65F6\u4E0D\u5199\u56DE
                + \u4F5C\u4E3A\u6761\u4EF6\u6811\u7684\u6839\u8282\u70B9\u65F6\uFF0C\u6761\u4EF6\u4E3A true \u624D\u5BFC\u51FA
            `
    };
  }
}
_init42 = __decoratorStart(_P);
Scope = __decorateElement(_init42, 0, "Scope", _Scope_decorators, Scope);
__runInitializers(_init42, 1, Scope);
_Timeout_decorators = [registerNode];
class Timeout extends (_Q = Node) {
  onTick(tree, input) {
    const child = this.children[0];
    const time = tree.context.time;
    let expired = tree.getState(this);
    if (expired === void 0) {
      expired = time + this._checkOneof(input, 0, this.args.time, 0);
    } else if (time >= expired) {
      child.abort(tree);
      return "failure";
    }
    const status = child.tick(tree);
    if (status === "running") {
      tree.setState(this, expired);
    }
    return status;
  }
  static get descriptor() {
    return {
      name: "Timeout",
      type: "Decorator",
      group: ["Core"],
      children: 1,
      status: ["|success", "|running", "failure"],
      desc: "\u9650\u65F6\u6267\u884C\u5B50\u8282\u70B9\uFF0C\u8D85\u65F6\u8FD4\u56DE\u5931\u8D25",
      input: ["\u8D85\u65F6\u65F6\u95F4?"],
      args: [
        {
          name: "time",
          type: "float?",
          desc: "\u8D85\u65F6\u65F6\u95F4",
          oneof: "\u8D85\u65F6\u65F6\u95F4"
        }
      ],
      doc: `
                + \u53EA\u80FD\u6709\u4E00\u4E2A\u5B50\u8282\u70B9\uFF0C\u591A\u4E2A\u4EC5\u6267\u884C\u7B2C\u4E00\u4E2A
                + \u5B50\u8282\u70B9\u8FD0\u884C\u8D85\u8FC7 \`\u8D85\u65F6\u65F6\u95F4\` \u65F6\uFF0C\u4E2D\u6B62\u5B50\u8282\u70B9\u5E76\u8FD4\u56DE \`failure\`
                + \u6CA1\u6709\u8D85\u65F6\u524D\uFF0C\u8FD4\u56DE\u5B50\u8282\u70B9\u7684\u72B6\u6001
            `
    };
  }
}
_init43 = __decoratorStart(_Q);
Timeout = __decorateElement(_init43, 0, "Timeout", _Timeout_decorators, Timeout);
__runInitializers(_init43, 1, Timeout);
export {
  Blackboard,
  Context,
  ERROR,
  ExpressionEvaluator,
  Node,
  PriorityQueue,
  SKIP,
  Tree,
  filterNodeDescriptors,
  getNodeDescriptors,
  registerNode
};
