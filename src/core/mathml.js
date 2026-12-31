const MATHML_NS = 'http://www.w3.org/1998/Math/MathML';

const GREEK = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ϵ', zeta: 'ζ', eta: 'η',
  theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ',
  pi: 'π', varpi: 'ϖ', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'ϕ',
  chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ',
  Pi: 'Π', Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
};

const OPERATORS = {
  lt: '<', gt: '>', vert: '|', circ: '°', infty: '∞', perp: '⊥', angle: '∠',
  cdot: '·', times: '×', div: '÷', pm: '±', mp: '∓', le: '≤', leq: '≤', ge: '≥', geq: '≥',
  neq: '≠', ne: '≠', approx: '≈', equiv: '≡', in: '∈', notin: '∉', subset: '⊂', supset: '⊃',
  cup: '∪', cap: '∩', infinity: '∞', partial: '∂', nabla: '∇', sum: '∑', prod: '∏', int: '∫',
  to: '→', rightarrow: '→', leftarrow: '←', iff: '⟺', therefore: '∴', degree: '°', ldots: '…',
};

function el(name, text = null) {
  const node = document.createElementNS(MATHML_NS, name);
  if (text !== null) node.textContent = text;
  return node;
}

class LatexParser {
  constructor(source) {
    this.source = String(source || '').slice(0, 4000)
      .replace(/\\(?:limits|Big|big|scriptstyle|textstyle)\b/g, '')
      .replace(/\\overrightarrow\b/g, '\\vec');
    this.index = 0;
  }

  parse() {
    const row = this.sequence();
    return row;
  }

  sequence(stop = null) {
    const row = el('mrow');
    while (this.index < this.source.length) {
      const char = this.source[this.index];
      if (stop && char === stop) { this.index += 1; break; }
      if (/\s/.test(char)) { this.index += 1; continue; }
      if (char === '}') break;
      let atom = this.atom();
      let sub = null;
      let sup = null;
      while (this.index < this.source.length && (this.source[this.index] === '^' || this.source[this.index] === '_')) {
        const marker = this.source[this.index++];
        const value = this.scriptValue();
        if (marker === '^') sup = value;
        else sub = value;
      }
      if (sub && sup) {
        const combined = el('msubsup'); combined.append(atom, sub, sup); atom = combined;
      } else if (sub) {
        const combined = el('msub'); combined.append(atom, sub); atom = combined;
      } else if (sup) {
        const combined = el('msup'); combined.append(atom, sup); atom = combined;
      }
      row.append(atom);
    }
    return row;
  }

  scriptValue() {
    return this.group();
  }

  group() {
    while (/\s/.test(this.source[this.index] || '')) this.index++;
    if (this.index >= this.source.length) return el('mrow');
    if (/\d/.test(this.source[this.index])) return el('mn', this.source[this.index++]);
    if (/[A-Za-z]/.test(this.source[this.index])) return el('mi', this.source[this.index++]);
    if (this.source[this.index] !== '{') return this.atom();
    this.index++;
    return this.sequence('}');
  }

  command() {
    this.index += 1;
    const start = this.index;
    while (/[A-Za-z]/.test(this.source[this.index] || '')) this.index += 1;
    if (start === this.index) {
      const symbol = this.source[this.index] || '';
      this.index += 1;
      return el('mo', ({ ',': '⁣', '%': '%', '$': '$', '{': '{', '}': '}' })[symbol] || symbol);
    }
    const name = this.source.slice(start, this.index);
    if (name === 'mathop') return this.group();
    if (name === 'begin' && this.source.startsWith('{cases}', this.index)) {
      const end = this.source.indexOf('\\end{cases}', this.index);
      if (end !== -1) {
        const row = el('mrow'), table = el('mtable');
        table.setAttribute('columnalign', 'left');
        for (const line of this.source.slice(this.index + 7, end).split('\\\\')) {
          const tr = el('mtr');
          for (const column of line.split('&')) {
            const td = el('mtd');
            td.append(new LatexParser(column).parse());
            tr.append(td);
          }
          table.append(tr);
        }
        row.append(el('mo', '{'), table);
        this.index = end + '\\end{cases}'.length;
        return row;
      }
    }
    if (name === 'frac' || name === 'dfrac' || name === 'tfrac') {
      const numerator = this.group(); const denominator = this.group();
      const fraction = el('mfrac'); fraction.append(numerator, denominator); return fraction;
    }
    if (name === 'binom') {
      const numerator = this.group(); const denominator = this.group();
      const fraction = el('mfrac'); fraction.setAttribute('linethickness', '0'); fraction.append(numerator, denominator); return fraction;
    }
    if (name === 'overline' || name === 'bar' || name === 'vec' || name === 'hat' || name === 'widehat' || name === 'underline') {
      const content = this.group();
      const wrapper = el(name === 'underline' ? 'munder' : 'mover');
      wrapper.append(content, el('mo', name === 'underline' ? '¯' : name === 'vec' ? '→' : name === 'hat' || name === 'widehat' ? 'ˆ' : '¯'));
      wrapper.setAttribute('accent', 'true'); return wrapper;
    }
    if (name === 'sqrt') {
      let indexNode = null;
      if (this.source[this.index] === '[') {
        this.index += 1;
        const value = this.sequence(']');
        indexNode = value;
      }
      const radicand = this.group();
      if (indexNode) { const root = el('mroot'); root.append(radicand, indexNode); return root; }
      const root = el('msqrt'); root.append(radicand); return root;
    }
    if (name === 'text' || name === 'mathrm' || name === 'mathbf' || name === 'mathit') {
      const content = this.group();
      const wrapper = el(name === 'text' ? 'mtext' : 'mrow');
      if (content.childNodes.length) wrapper.append(...[...content.childNodes]);
      else wrapper.textContent = '';
      if (name === 'mathbf') wrapper.setAttribute('mathvariant', 'bold');
      if (name === 'mathit') wrapper.setAttribute('mathvariant', 'italic');
      return wrapper;
    }
    if (name === 'left' || name === 'right' || name === 'displaystyle' || name === ',') return el('mrow');
    if (GREEK[name]) return el('mi', GREEK[name]);
    if (OPERATORS[name]) return el('mo', OPERATORS[name]);
    const constants = { lg: 'lg', sin: 'sin', cos: 'cos', tan: 'tan', cot: 'cot', sec: 'sec', csc: 'csc', arcsin: 'arcsin', arccos: 'arccos', arctan: 'arctan', log: 'log', ln: 'ln', exp: 'exp', lim: 'lim', max: 'max', min: 'min', det: 'det', gcd: 'gcd' };
    if (constants[name]) return el('mi', constants[name]);
    return el('mi', name);
  }

  atom() {
    const char = this.source[this.index];
    if (char === '\\') return this.command();
    if (char === '{') return this.group();
    if (/[0-9]/.test(char)) {
      const start = this.index++;
      while (/[0-9.,]/.test(this.source[this.index] || '')) this.index += 1;
      return el('mn', this.source.slice(start, this.index));
    }
    if (/[A-Za-z]/.test(char)) {
      const start = this.index++;
      while (/[A-Za-z]/.test(this.source[this.index] || '')) this.index += 1;
      return el('mi', this.source.slice(start, this.index));
    }
    this.index += 1;
    if ('=+-*/()[]|<>!,;:'.includes(char)) return el('mo', char);
    return el('mtext', char);
  }
}

export function renderLatexMath(source, display = false) {
  const math = el('math');
  math.setAttribute('display', display ? 'block' : 'inline');
  math.setAttribute('aria-label', `Math formula: ${String(source).slice(0, 300)}`);
  try {
    math.append(new LatexParser(source).parse());
  } catch {
    const text = el('mtext', String(source));
    math.replaceChildren(text);
  }
  return math;
}
