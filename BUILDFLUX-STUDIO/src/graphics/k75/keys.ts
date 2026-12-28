/** Which key is where, and which key of the visitor's own keyboard belongs to it. */

export interface Key {
  id: string;
  /** centre on the deck, mm */
  x: number;
  u: number;
}

const PITCH = 19.05;

/** `KeyboardEvent.code` to the names in the model, where they differ from the letter or digit. */
const CODES: Record<string, string> = {
  Escape: 'Esc', Backquote: 'Grave', Minus: 'Minus', Equal: 'Equal', Backspace: 'Backspace', Home: 'Home', Tab: 'Tab', BracketLeft: 'LBracket', BracketRight: 'RBracket',
  Backslash: 'Backslash', PageUp: 'PgUp', CapsLock: 'CapsLock', Semicolon: 'Semicolon', Quote: 'Quote', Enter: 'Enter', PageDown: 'PgDn', ShiftLeft: 'LShift', Comma: 'Comma',
  Period: 'Period', Slash: 'Slash', ShiftRight: 'RShift', ArrowUp: 'Up', ControlLeft: 'LCtrl', MetaLeft: 'LWin', AltLeft: 'LAlt', Space: 'Space', AltRight: 'RAlt',
  ContextMenu: 'Fn', ControlRight: 'RCtrl', ArrowLeft: 'Left', ArrowDown: 'Down', ArrowRight: 'Right', PrintScreen: 'Prt', Delete: 'Del', IntlBackslash: 'LShift',
};

export class Keys {
  private byName: Map<string, number>;
  /** half the width of every key, mm */
  readonly half: number[];

  constructor(private keys: Key[]) {
    this.byName = new Map(keys.map((k, i) => [k.id, i]));
    this.half = keys.map(() => PITCH / 2);
    // The model stores centres only. Below the function row the keys touch, so each one ends where
    // the next begins, starting from the left edge of the field.
    const left = Math.min(...keys.map((k) => k.x)) - PITCH / 2;
    const top = Math.max(...keys.map((k) => k.u));
    for (const u of new Set(keys.map((k) => k.u))) {
      if (u === top) continue;
      let edge = left;
      const row = keys.map((k, i) => ({ k, i })).filter(({ k }) => k.u === u);
      for (const { k, i } of row.sort((a, b) => a.k.x - b.k.x)) {
        this.half[i] = k.x - edge;
        edge = k.x + this.half[i]!;
      }
    }
  }

  /** the key that belongs to a key of the visitor's keyboard */
  typed(code: string): number | undefined {
    return this.byName.get(CODES[code] ?? code.replace(/^(Key|Digit)/, ''));
  }

  /** the key at a place on the deck, in mm */
  at(x: number, u: number): number | undefined {
    const i = this.keys.findIndex((k, n) => Math.abs(k.u - u) <= PITCH / 2 && Math.abs(k.x - x) <= this.half[n]!);
    return i < 0 ? undefined : i;
  }
}
