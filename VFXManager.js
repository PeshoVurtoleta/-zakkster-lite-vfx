/**
 * @zakkster/lite-vfx — Recipe-Based Visual Effects Manager
 *
 * Combines SoaParticleEngine with a recipe system for declarative,
 * deterministic VFX. Register recipes once, spawn anywhere.
 *
 * Depends on: @zakkster/lite-soa-particle-engine, @zakkster/lite-lerp, @zakkster/lite-color
 */

import { SoaParticleEngine } from '@zakkster/lite-soa-particle-engine';
import { lerp } from '@zakkster/lite-lerp';
import { toCssOklch } from '@zakkster/lite-color';

export class VFXManager {
    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} [maxParticles=2000]
     */
    constructor(ctx, maxParticles = 2000) {
        this.ctx = ctx;
        this.engine = new SoaParticleEngine(maxParticles);
        this._destroyed = false;

        // Fast O(1) array lookup by recipe ID (integer index)
        this.recipes = [];

        this.engine.onTick(this._render.bind(this));
    }

    /**
     * Register a VFX recipe. Recipe ID must be a non-negative integer.
     *
     * @param {Object} recipe
     * @param {number} recipe.id         Unique integer ID (used as array index)
     * @param {number[]} recipe.count    [min, max] particles per burst
     * @param {number[]} recipe.life     [min, max] lifetime in seconds
     * @param {number[]} recipe.speed    [min, max] starting speed
     * @param {number[]} recipe.angle    [min, max] emission angle in radians
     * @param {number} recipe.gravity    Gravity acceleration (px/s²)
     * @param {number} recipe.friction   Per-frame velocity multiplier (0–1)
     * @param {number[]} recipe.size     [birth, death] pixel size
     * @param {Function} recipe.colorFn  (progress: 0→1) → OKLCH color object
     * @param {string} [recipe.blendMode='source-over'] Canvas composite operation
     * @param {string} [recipe.shape='rect'] 'rect' or 'circle'
     */
    register(recipe) {
        if (!Number.isInteger(recipe.id) || recipe.id < 0) {
            throw new Error("VFXManager: Recipe ID must be a non-negative integer.");
        }
        this.recipes[recipe.id] = recipe;
    }

    start() { this.engine.start(); }
    stop()  { this.engine.stop(); }
    clear() { this.engine.clear(); }

    /**
     * Spawn particles at (x, y) using a recipe and RNG.
     *
     * @param {number} x
     * @param {number} y
     * @param {Object} recipe   A registered recipe object
     * @param {{ int: Function, range: Function }} rng  RNG with .int() and .range()
     */
    spawn(x, y, recipe, rng) {
        if (this._destroyed) return;

        const count = rng.int(recipe.count[0], recipe.count[1]);

        for (let i = 0; i < count; i++) {
            const angle = rng.range(recipe.angle[0], recipe.angle[1]);
            const speed = rng.range(recipe.speed[0], recipe.speed[1]);
            const life  = rng.range(recipe.life[0], recipe.life[1]);

            this.engine.emit(
                x, y,
                Math.cos(angle) * speed,
                Math.sin(angle) * speed,
                life,
                recipe.id
            );
        }
    }

    /**
     * Destroy the manager and its engine. Idempotent.
     */
    destroy() {
        if (this._destroyed) return;
        this._destroyed = true;
        this.engine.destroy();
        this.recipes = [];
        this.ctx = null;
    }

    /** @private The hot render loop — called by the engine every frame. */
    _render(dt, x, y, vx, vy, life, invLife, data, max) {
        const { ctx } = this;
        if (!ctx) return;

        let currentBlendMode = 'source-over';
        ctx.globalCompositeOperation = currentBlendMode;

        for (let i = 0; i < max; i++) {
            if (life[i] <= 0) {
                life[i] = 0;
                continue;
            }

            const recipe = this.recipes[data[i]];
            if (!recipe) continue;

            // Physics
            life[i] -= dt;
            vx[i] *= recipe.friction;
            vy[i] *= recipe.friction;
            vy[i] += recipe.gravity * dt;
            x[i] += vx[i] * dt;
            y[i] += vy[i] * dt;

            // Normalized progress: 0.0 at birth → 1.0 at death
            const progress = Math.max(0, life[i] * invLife[i]);
            const invertedProgress = 1 - progress;

            // Blend mode caching — only update when it actually changes
            const targetBlend = recipe.blendMode || 'source-over';
            if (currentBlendMode !== targetBlend) {
                currentBlendMode = targetBlend;
                ctx.globalCompositeOperation = currentBlendMode;
            }

            // Visual properties
            const currentSize = lerp(recipe.size[0], recipe.size[1], invertedProgress);
            ctx.globalAlpha = progress;
            ctx.fillStyle = toCssOklch(recipe.colorFn(invertedProgress));

            // Render shape
            if (recipe.shape === 'circle') {
                ctx.beginPath();
                ctx.arc(x[i], y[i], currentSize / 2, 0, Math.PI * 2);
                ctx.fill();
            } else {
                const half = currentSize / 2;
                ctx.fillRect(x[i] - half, y[i] - half, currentSize, currentSize);
            }
        }

        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1.0;
    }
}

export default VFXManager;
