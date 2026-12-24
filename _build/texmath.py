"""
A small TeX -> MathML converter.

Browsers draw MathML natively, so equations on the site need no JavaScript and
no library. This covers the slice of TeX the course uses. Unknown commands
raise an error, so a typo fails the build and never reaches the page.

    from texmath import tex
    tex(r"V_m = \\frac{RT}{F} \\ln \\frac{a}{b}", display=True)
"""
import html
import re

GREEK = {
    "alpha": "α", "beta": "β", "gamma": "γ", "delta": "δ", "epsilon": "ε", "varepsilon": "ε", "zeta": "ζ",
    "eta": "η", "theta": "θ", "kappa": "κ", "lambda": "λ", "mu": "μ", "nu": "ν", "xi": "ξ", "pi": "π",
    "rho": "ρ", "sigma": "σ", "tau": "τ", "phi": "φ", "varphi": "φ", "chi": "χ", "psi": "ψ", "omega": "ω",
    "Gamma": "Γ", "Delta": "Δ", "Theta": "Θ", "Lambda": "Λ", "Sigma": "Σ", "Phi": "Φ", "Psi": "Ψ", "Omega": "Ω",
    "ell": "ℓ", "infty": "∞", "partial": "∂", "nabla": "∇",
}
OPS = {
    "cdot": "⋅", "times": "×", "approx": "≈", "sim": "∼", "le": "≤", "leq": "≤", "ge": "≥", "geq": "≥",
    "ne": "≠", "pm": "±", "mp": "∓", "to": "→", "rightarrow": "→", "leftarrow": "←", "Rightarrow": "⇒", "in": "∈",
    "propto": "∝", "ll": "≪", "gg": "≫", "equiv": "≡", "mid": "∣", "cdots": "⋯", "ldots": "…", "dots": "…",
    "circ": "∘", "top": "⊤", "prime": "′", "langle": "⟨", "rangle": "⟩", "lfloor": "⌊", "rfloor": "⌋", "lVert": "‖", "rVert": "‖",
}
LIMIT_OPS = {"sum": "∑", "prod": "∏"}
FUNCS = {"ln", "log", "exp", "sin", "cos", "tan", "det", "tr", "var", "atan", "arccos", "sign", "round"}
LIMIT_FUNCS = {"min", "max", "arg", "argmax", "argmin", "lim"}
ACCENTS = {"hat": "^", "bar": "¯", "dot": "˙", "tilde": "~", "vec": "→", "ddot": "¨"}
RELS = {"approx", "sim", "le", "leq", "ge", "geq", "ne", "to", "rightarrow", "leftarrow", "Rightarrow", "in", "propto", "ll", "gg", "equiv", "mid"}
BINS = {"cdot", "times", "pm", "mp", "circ"}
SPACES = {",": "0.167em", ":": "0.222em", ";": "0.278em", " ": "0.25em", "quad": "1em", "qquad": "2em", "!": "-0.167em"}

THIN = '<mspace width="0.167em"/>'

TOKEN = re.compile(r"\\[a-zA-Z]+|\\.|[{}^_&]|\d+(?:\.\d+)?|\s+|.", re.S)


def _bold(ch):
    if "a" <= ch <= "z":
        return chr(0x1D41A + ord(ch) - 97)
    if "A" <= ch <= "Z":
        return chr(0x1D400 + ord(ch) - 65)
    return {"Σ": "𝚺", "μ": "𝛍", "Λ": "𝚲", "λ": "𝛌", "ω": "𝛚", "θ": "𝛉"}.get(ch, ch)


class _Parser:
    def __init__(self, src, display=True):
        self.display = display
        self.t = TOKEN.findall(src)
        self.i = 0
        self.src = src

    # -- token helpers
    def skip(self):
        while self.i < len(self.t) and self.t[self.i].isspace():
            self.i += 1

    def peek(self):
        self.skip()
        return self.t[self.i] if self.i < len(self.t) else None

    def next(self):
        self.skip()
        tok = self.t[self.i]
        self.i += 1
        return tok

    def fail(self, why):
        raise ValueError(f"TeX: {why} in: {self.src}")

    def raw_group(self):
        """Text inside {...}, whitespace kept."""
        if self.next() != "{":
            self.fail("expected {")
        depth, out = 1, []
        while True:
            if self.i >= len(self.t):
                self.fail("unclosed {")
            tok = self.t[self.i]
            self.i += 1
            if tok == "{":
                depth += 1
            elif tok == "}":
                depth -= 1
                if depth == 0:
                    return "".join(out)
            out.append(tok)

    # -- grammar
    def arg(self):
        """One TeX argument: a {group} or a single atom."""
        if self.peek() == "{":
            self.next()
            nodes = self.row({"}"})
            self.next()
            return self.wrap(nodes)
        return self.atom()

    @staticmethod
    def wrap(nodes):
        return nodes[0] if len(nodes) == 1 else "<mrow>" + "".join(nodes) + "</mrow>"

    @staticmethod
    def kind(tok, prev):
        """What a token is to its neighbors. TeX spaces a formula by this, and so do we."""
        name = tok[1:]
        if tok[0] == "\\" and name in SPACES:
            return "space"
        if name in FUNCS or name in LIMIT_FUNCS or name == "operatorname":
            return "func"
        if tok in ("=", "<", ">", ":") or name in RELS:
            return "rel"
        if tok in ("+", "-", "*", "/") or name in BINS:
            return "bin"
        if tok in ("(", "[", "\\{", "\\langle", "\\lfloor"):
            return "open"
        if tok in (",", ";"):
            return "punct"
        if tok == "|":
            return "ord" if prev in ("ord", "func") else "open"
        return "ord"

    def row(self, stops):
        out, prev, spaced = [], None, False
        while True:
            p = self.peek()
            if p is None:
                if None in stops:
                    return out
                self.fail(f"expected one of {stops}")
            if p in stops:
                return out
            kind = self.kind(p, prev)
            node = self.scripted()
            if p in ("+", "-") and prev in ("open", "rel", "bin", "punct"):  # a sign, not a sum: it belongs to what follows
                node = node.replace("<mo>", '<mo form="prefix">', 1)
            if kind == "func":      # m cos x: a thin space on both sides, none before a bracket
                if prev == "ord" and not spaced:
                    out.append(THIN)
                after = self.peek()
                if not (after is None or after in stops or after in ("(", "[", "\\left", ",", ")", "]") or after[1:] in SPACES and after[0] == "\\"):
                    node += THIN
            out.append(node)
            spaced = kind == "space"
            prev = prev if spaced else kind

    def scripted(self):
        limits = False
        p = self.peek()
        if p and p[1:] in LIMIT_OPS or p and p[1:] in LIMIT_FUNCS:
            limits = True
        base = self.atom()
        sub = sup = None
        while self.peek() in ("^", "_", "'"):
            op = self.next()
            if op == "'":
                sup = "<mo>′</mo>"
            elif op == "^":
                sup = self.arg()
            else:
                sub = self.arg()
        if sub is None and sup is None:
            return base
        a, b, c = ("munder", "mover", "munderover") if limits else ("msub", "msup", "msubsup")
        if sup is None:
            return f"<{a}>{base}{sub}</{a}>"
        if sub is None:
            return f"<{b}>{base}{sup}</{b}>"
        return f"<{c}>{base}{sub}{sup}</{c}>"

    def table(self, env):
        rows, cell, row = [], [], []
        while True:
            cell = self.row({"&", "\\\\", "\\end"})
            tok = self.next()
            row.append(self.wrap(cell) if cell else "<mrow></mrow>")
            if tok == "&":
                continue
            rows.append(row)
            row = []
            if tok == "\\end":
                if self.raw_group() != env:
                    self.fail("mismatched environment")
                break
        rows = [r for r in rows if any(c != "<mrow></mrow>" for c in r)]
        if env == "aligned":    # a sign at the start of a cell still stands between two terms, so it needs its spaces
            rows = [[re.sub(r"^(<mrow>)?<mo>([−+-])</mo>", r'\1<mo form="infix">\2</mo>', c) if k % 2 else c for k, c in enumerate(r)] for r in rows]
        align = {"aligned": "right left", "cases": "left"}.get(env, "center")
        cols = align.split()
        body = "".join(
            "<mtr>" + "".join(
                f'<mtd style="text-align:{cols[min(k, len(cols) - 1)] if env != "aligned" else cols[k % 2]}">{c}</mtd>'
                for k, c in enumerate(r)
            ) + "</mtr>" for r in rows
        )
        t = f'<mtable class="{env}"{' displaystyle="true"' if env == "aligned" else ""}>{body}</mtable>'
        if env in ("bmatrix", "pmatrix"):
            left, right = "[]" if env == "bmatrix" else "()"
            return f"<mrow><mo>{left}</mo>{t}<mo>{right}</mo></mrow>"
        if env == "cases":
            return f"<mrow><mo>{{</mo>{t}</mrow>"
        return t

    def fence(self):
        tok = self.next()
        return {"\\{": "{", "\\}": "}", ".": "", "\\langle": "⟨", "\\rangle": "⟩", "\\|": "‖"}.get(tok, tok)

    def atom(self):
        tok = self.next()
        if tok == "{":
            nodes = self.row({"}"})
            self.next()
            return self.wrap(nodes)
        if tok[0].isdigit():
            return f"<mn>{tok}</mn>"
        if tok[0] != "\\":
            if tok.isalpha():
                return f"<mi>{tok}</mi>"
            if tok == "-":
                return "<mo>−</mo>"
            if tok == "*":
                return "<mo>∗</mo>"
            if tok == "|":
                return '<mo stretchy="false" lspace="0" rspace="0">|</mo>'
            if tok in "()[]":
                return f'<mo stretchy="false">{tok}</mo>'
            if tok == "/":
                return '<mo lspace="0.05em" rspace="0.05em">/</mo>'
            return f"<mo>{html.escape(tok)}</mo>"
        name = tok[1:]
        if name in GREEK:
            normal = ' mathvariant="normal"' if name[0].isupper() or name in ("infty", "partial", "nabla") else ""
            return f"<mi{normal}>{GREEK[name]}</mi>"
        if name in OPS:
            return f"<mo>{OPS[name]}</mo>"
        if name in LIMIT_OPS:
            return f"<mo>{LIMIT_OPS[name]}</mo>"
        if name == "int":
            return "<mo>∫</mo>"
        if name in FUNCS or name in LIMIT_FUNCS:
            label = {"argmax": "arg max", "argmin": "arg min"}.get(name, name)
            return f"<mi>{label}</mi>"
        if name == "overline":                                                    # a bar as long as what's below it
            return f'<mover accent="true">{self.arg()}<mo stretchy="true">‾</mo></mover>'
        if name in ACCENTS:
            near = "true" if name in ("hat", "dot", "ddot") else "false"     # Safari sets a hat or dot close to its letter only if it may stretch; a bar would get too long
            return f'<mover accent="true">{self.arg()}<mo stretchy="{near}">{ACCENTS[name]}</mo></mover>'
        if name in SPACES:
            return f'<mspace width="{SPACES[name]}"/>'
        if name in ("frac", "tfrac", "dfrac"):
            a, b = self.arg(), self.arg()
            return f"<mfrac>{a}{b}</mfrac>"
        if name == "binom":
            a, b = self.arg(), self.arg()
            return f'<mrow><mo>(</mo><mfrac linethickness="0">{a}{b}</mfrac><mo>)</mo></mrow>'
        if name == "sqrt":
            if self.peek() == "[":
                self.next()
                n = self.wrap(self.row({"]"}))
                self.next()
                return f"<mroot>{self.arg()}{n}</mroot>"
            a = self.arg()
            if not self.display and re.fullmatch(r"<mi>.</mi>", a):   # √N in a sentence: Chrome leaves a gap after a real root
                return f'<mrow><mo form="prefix" stretchy="false" lspace="0" rspace="0">√</mo>{a}</mrow>'
            return f"<msqrt>{a}</msqrt>"
        if name in ("text", "mathrm", "operatorname", "textit"):
            s = html.escape(self.raw_group())
            if name == "text":
                return "<mtext>" + re.sub(r"^ | $", "\u00a0", s) + "</mtext>"  # browsers drop plain spaces at the ends
            s = s.strip()
            return f'<mi mathvariant="normal">{s}</mi>' if len(s) == 1 else f"<mi>{s}</mi>"
        if name in ("mathbf", "boldsymbol"):
            s = self.raw_group().strip()
            s = GREEK.get(s[1:], s) if s.startswith("\\") else s
            return f'<mi mathvariant="normal">{"".join(_bold(c) for c in s)}</mi>'
        if name == "class":
            cls = self.raw_group()
            return f'<mrow class="{cls}">{self.arg()}</mrow>'
        if name == "underbrace":
            inner = self.arg()
            label = "<mrow></mrow>"
            if self.peek() == "_":
                self.next()
                label = self.arg()
            return f'<munder><munder>{inner}<mo stretchy="true">⏟</mo></munder>{label}</munder>'
        if name == "left":
            a = self.fence()
            nodes = self.row({"\\right"})
            self.next()
            b = self.fence()
            fa = f"<mo>{html.escape(a)}</mo>" if a else ""
            fb = f"<mo>{html.escape(b)}</mo>" if b else ""
            return f"<mrow>{fa}{''.join(nodes)}{fb}</mrow>"
        if name == "begin":
            return self.table(self.raw_group())
        if name in ("%", "$", "#", "&", "{", "}", "_"):
            return f"<mo>{html.escape(name)}</mo>"
        if name == "|":
            return '<mo stretchy="false">‖</mo>'
        self.fail(f"unknown command \\{name}")


def tex(src, display=False):
    p = _Parser(src.strip(), display)
    body = "".join(p.row({None}))
    alt = html.escape(re.sub(r"\\class\{[^}]*\}", "", re.sub(r"\s+", " ", src.strip())), quote=True)
    if display:
        return f'<math display="block" alttext="{alt}"><mrow>{body}</mrow></math>'
    return f'<math alttext="{alt}"><mrow>{body}</mrow></math>'


if __name__ == "__main__":
    import sys
    print(tex(sys.argv[1], display=True))
