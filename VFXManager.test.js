import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock SoaParticleEngine
vi.mock('@zakkster/lite-soa-particle-engine', () => {
    class MockEngine {
        constructor(max) {
            this.max = max;
            this._onTick = null;
            this._emitted = [];
            this._started = false;
            this._destroyed = false;
        }
        onTick(cb) { this._onTick = cb; }
        emit(x, y, vx, vy, life, data) { this._emitted.push({ x, y, vx, vy, life, data }); }
        start() { this._started = true; }
        stop() { this._started = false; }
        clear() { this._emitted = []; }
        destroy() { this._destroyed = true; }
    }
    return { SoaParticleEngine: MockEngine, default: MockEngine };
});

vi.mock('@zakkster/lite-lerp', () => ({
    lerp: (a, b, t) => a + (b - a) * t,
}));

vi.mock('@zakkster/lite-color', () => ({
    toCssOklch: ({ l, c, h }) => `oklch(${l} ${c} ${h})`,
}));

import { VFXManager } from './VFXManager.js';

const mockRecipe = {
    id: 1,
    count: [5, 10],
    life: [0.5, 1.0],
    speed: [100, 200],
    angle: [0, Math.PI * 2],
    gravity: 200,
    friction: 0.95,
    size: [6, 0],
    colorFn: (t) => ({ l: 1 - t, c: 0.2, h: 30 }),
    blendMode: 'screen',
    shape: 'rect',
};

const mockRng = {
    int: vi.fn((min, max) => Math.floor((min + max) / 2)),
    range: vi.fn((min, max) => (min + max) / 2),
};

describe('🎆 VFXManager', () => {
    let vfx, ctx;

    beforeEach(() => {
        vi.clearAllMocks();
        ctx = {
            globalCompositeOperation: 'source-over',
            globalAlpha: 1,
            fillStyle: '',
            fillRect: vi.fn(),
            beginPath: vi.fn(),
            arc: vi.fn(),
            fill: vi.fn(),
        };
        vfx = new VFXManager(ctx, 500);
    });

    afterEach(() => { vfx?.destroy(); });

    describe('constructor', () => {
        it('creates engine with maxParticles', () => {
            expect(vfx.engine.max).toBe(500);
        });

        it('registers onTick callback', () => {
            expect(vfx.engine._onTick).toBeTypeOf('function');
        });
    });

    describe('register()', () => {
        it('stores recipe by ID', () => {
            vfx.register(mockRecipe);
            expect(vfx.recipes[1]).toBe(mockRecipe);
        });

        it('throws on invalid ID', () => {
            expect(() => vfx.register({ id: -1 })).toThrow(/non-negative/);
            expect(() => vfx.register({ id: 1.5 })).toThrow(/non-negative/);
        });
    });

    describe('spawn()', () => {
        it('emits particles via engine', () => {
            vfx.register(mockRecipe);
            vfx.spawn(100, 200, mockRecipe, mockRng);
            expect(vfx.engine._emitted.length).toBeGreaterThan(0);
        });

        it('uses rng.int for count', () => {
            vfx.spawn(0, 0, mockRecipe, mockRng);
            expect(mockRng.int).toHaveBeenCalledWith(5, 10);
        });

        it('uses rng.range for angle/speed/life', () => {
            vfx.spawn(0, 0, mockRecipe, mockRng);
            expect(mockRng.range).toHaveBeenCalled();
        });

        it('is no-op after destroy', () => {
            vfx.destroy();
            vfx.spawn(0, 0, mockRecipe, mockRng);
            expect(vfx.engine._emitted.length).toBe(0);
        });
    });

    describe('lifecycle', () => {
        it('start/stop delegate to engine', () => {
            vfx.start();
            expect(vfx.engine._started).toBe(true);
            vfx.stop();
            expect(vfx.engine._started).toBe(false);
        });

        it('clear delegates to engine', () => {
            vfx.engine._emitted.push({});
            vfx.clear();
            expect(vfx.engine._emitted.length).toBe(0);
        });
    });

    describe('destroy()', () => {
        it('destroys the engine', () => {
            vfx.destroy();
            expect(vfx.engine._destroyed).toBe(true);
        });

        it('nulls ctx', () => {
            vfx.destroy();
            expect(vfx.ctx).toBeNull();
        });

        it('is idempotent', () => {
            vfx.destroy();
            expect(() => vfx.destroy()).not.toThrow();
        });
    });
});
