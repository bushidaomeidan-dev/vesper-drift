const GAME_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'Space',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyE', 'KeyM', 'KeyL', 'KeyF', 'KeyH', 'KeyR',
  'Enter', 'Escape'
]);

export class Input {
  constructor() {
    this.keys = {};
    this.prevKeys = {};
    this._edge = new Set();
    this.mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
    this.waypoint = null;
    this._canvas = null;
    this._attached = false;
  }

  attach(canvas) {
    if (this._attached) return;
    this._canvas = canvas;
    this._attached = true;

    const toCanvas = (e) => {
      const rect = e.target === this._canvas && e.target.getBoundingClientRect
        ? e.target.getBoundingClientRect()
        : this._canvas.getBoundingClientRect();
      const sx = rect.width ? this._canvas.width / rect.width : 1;
      const sy = rect.height ? this._canvas.height / rect.height : 1;
      return {
        x: (e.clientX - rect.left) * sx,
        y: (e.clientY - rect.top) * sy
      };
    };

    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (!e.repeat) {
        this._edge.add(e.code);
      }
      if (GAME_KEYS.has(e.code)) {
        e.preventDefault();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    window.addEventListener('mousemove', (e) => {
      const pos = toCanvas(e);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
    });

    window.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        const pos = toCanvas(e);
        this.mouse.x = pos.x;
        this.mouse.y = pos.y;
        this.mouse.clicked = true;
        this.mouse.clickX = pos.x;
        this.mouse.clickY = pos.y;
      }
    });

    window.addEventListener('blur', () => {
      this.keys = {};
      this.prevKeys = {};
      this._edge.clear();
      this.mouse.clicked = false;
    });
  }

  consumeClick() {
    if (!this.mouse.clicked) return null;
    this.mouse.clicked = false;
    return { x: this.mouse.clickX, y: this.mouse.clickY };
  }

  pressed(code) {
    return this._edge.has(code);
  }

  endFrame() {
    this._edge.clear();
    this.prevKeys = { ...this.keys };
  }

  axis() {
    return {
      w: !!this.keys.KeyW,
      a: !!this.keys.KeyA,
      s: !!this.keys.KeyS,
      d: !!this.keys.KeyD,
      up: !!this.keys.ArrowUp,
      down: !!this.keys.ArrowDown,
      left: !!this.keys.ArrowLeft,
      right: !!this.keys.ArrowRight,
      space: !!this.keys.Space
    };
  }
}
