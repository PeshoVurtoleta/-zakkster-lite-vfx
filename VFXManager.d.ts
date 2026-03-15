import type { SoaParticleEngine } from '@zakkster/lite-soa-particle-engine';
import type { OklchColor } from '@zakkster/lite-color';

export interface VFXRecipe {
    id: number;
    count: [number, number];
    life: [number, number];
    speed: [number, number];
    angle: [number, number];
    gravity: number;
    friction: number;
    size: [number, number];
    colorFn: (progress: number) => OklchColor;
    blendMode?: GlobalCompositeOperation;
    shape?: 'rect' | 'circle';
}

export interface VFXRng {
    int(min: number, max: number): number;
    range(min: number, max: number): number;
}

export class VFXManager {
    readonly engine: SoaParticleEngine;
    recipes: VFXRecipe[];

    constructor(ctx: CanvasRenderingContext2D, maxParticles?: number);
    register(recipe: VFXRecipe): void;
    spawn(x: number, y: number, recipe: VFXRecipe, rng: VFXRng): void;
    start(): void;
    stop(): void;
    clear(): void;
    destroy(): void;
}

export default VFXManager;
