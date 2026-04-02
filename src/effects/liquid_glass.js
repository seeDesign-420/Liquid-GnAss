import GObject from 'gi://GObject';

import * as utils from '../conveniences/utils.js';
const Shell = await utils.import_in_shell_only('gi://Shell');
const Clutter = await utils.import_in_shell_only('gi://Clutter');

const SHADER_FILENAME = 'liquid_glass.glsl';
const DEFAULT_PARAMS = {
    noise: 0.15,
    lightness: 0.5,              // EV-based exposure
    bevel_intensity: 0.9,
    bevel_width: 3.0,
    aberration: 0.025,
    corner_radius: 12.0,
    refraction_amount: 0.6,
    refraction_height: 1.0,      // Fraction of min(halfSize) — 1.0 = full coverage
    depth_effect: 0.15,          // NEW: center-biased warp
    light_angle: 1.05,           // NEW: ~60 degrees
    highlight_falloff: 2.0,      // Edge glow concentration
    outline_intensity: 0.35,     // Glass outline opacity (0.0–1.0)
    outline_width: 1.5,          // Glass outline thickness in pixels
    gamma: 1.0,                  // Gamma correction
    tint_r: 1.0,
    tint_g: 1.0,
    tint_b: 1.0,
    tint_opacity: 0.0,
    quality: 2.0,
};


export const LiquidGlassEffect = utils.IS_IN_PREFERENCES ?
    { default_params: DEFAULT_PARAMS } :
    new GObject.registerClass({
        GTypeName: "LiquidGlassEffect",
        Properties: {
            'noise': GObject.ParamSpec.double(
                `noise`, `Noise`,
                `Amount of frosted grain noise`,
                GObject.ParamFlags.READWRITE,
                0.0, 1.0, 0.15,
            ),
            'lightness': GObject.ParamSpec.double(
                `lightness`, `Lightness`,
                `EV-based exposure adjustment (-2 darker, +2 brighter)`,
                GObject.ParamFlags.READWRITE,
                -2.0, 2.0, 0.5,
            ),
            'bevel-intensity': GObject.ParamSpec.double(
                `bevel-intensity`, `Bevel Intensity`,
                `Brightness of the directional edge highlight`,
                GObject.ParamFlags.READWRITE,
                0.0, 2.0, 0.9,
            ),
            'bevel-width': GObject.ParamSpec.double(
                `bevel-width`, `Bevel Width`,
                `Width of the highlight rim in pixels`,
                GObject.ParamFlags.READWRITE,
                0.0, 20.0, 3.0,
            ),
            'aberration': GObject.ParamSpec.double(
                `aberration`, `Aberration`,
                `Chromatic aberration / spectral dispersion strength`,
                GObject.ParamFlags.READWRITE,
                0.0, 0.05, 0.025,
            ),
            'corner-radius': GObject.ParamSpec.double(
                `corner-radius`, `Corner Radius`,
                `SDF rounded rect corner radius`,
                GObject.ParamFlags.READWRITE,
                0.0, 50.0, 12.0,
            ),
            'refraction-amount': GObject.ParamSpec.double(
                `refraction-amount`, `Refraction Amount`,
                `Convex lens warp magnitude`,
                GObject.ParamFlags.READWRITE,
                0.0, 1.0, 0.6,
            ),
            'refraction-height': GObject.ParamSpec.double(
                `refraction-height`, `Refraction Height`,
                `Fraction of surface covered by refraction (1.0 = full)`,
                GObject.ParamFlags.READWRITE,
                0.0, 1.0, 1.0,
            ),
            'depth-effect': GObject.ParamSpec.double(
                `depth-effect`, `Depth Effect`,
                `Center-biased warp for 3D dome feel`,
                GObject.ParamFlags.READWRITE,
                0.0, 1.0, 0.15,
            ),
            'light-angle': GObject.ParamSpec.double(
                `light-angle`, `Light Angle`,
                `Direction of the edge highlight in radians`,
                GObject.ParamFlags.READWRITE,
                0.0, 6.2832, 1.05,
            ),
            'highlight-falloff': GObject.ParamSpec.double(
                `highlight-falloff`, `Highlight Falloff`,
                `Edge glow concentration exponent`,
                GObject.ParamFlags.READWRITE,
                0.5, 10.0, 2.0,
            ),
            'outline-intensity': GObject.ParamSpec.double(
                `outline-intensity`, `Outline Intensity`,
                `Opacity of the glass edge outline`,
                GObject.ParamFlags.READWRITE,
                0.0, 1.0, 0.35,
            ),
            'outline-width': GObject.ParamSpec.double(
                `outline-width`, `Outline Width`,
                `Width of the glass edge outline in pixels`,
                GObject.ParamFlags.READWRITE,
                0.0, 5.0, 1.5,
            ),
            'gamma': GObject.ParamSpec.double(
                `gamma`, `Gamma`,
                `Gamma correction power`,
                GObject.ParamFlags.READWRITE,
                0.1, 3.0, 1.0,
            ),
            'tint-r': GObject.ParamSpec.double(
                `tint-r`, `Tint Red`,
                `Red channel of the surface tint`,
                GObject.ParamFlags.READWRITE,
                0.0, 1.0, 1.0,
            ),
            'tint-g': GObject.ParamSpec.double(
                `tint-g`, `Tint Green`,
                `Green channel of the surface tint`,
                GObject.ParamFlags.READWRITE,
                0.0, 1.0, 1.0,
            ),
            'tint-b': GObject.ParamSpec.double(
                `tint-b`, `Tint Blue`,
                `Blue channel of the surface tint`,
                GObject.ParamFlags.READWRITE,
                0.0, 1.0, 1.0,
            ),
            'tint-opacity': GObject.ParamSpec.double(
                `tint-opacity`, `Tint Opacity`,
                `Tint blend strength`,
                GObject.ParamFlags.READWRITE,
                0.0, 1.0, 0.0,
            ),
            'quality': GObject.ParamSpec.double(
                `quality`, `Quality`,
                `Quality tier: 0=Lite, 1=Standard, 2=Full`,
                GObject.ParamFlags.READWRITE,
                0.0, 2.0, 2.0,
            ),
        }
    }, class LiquidGlassEffect extends Clutter.ShaderEffect {
        constructor(params) {
            super(params);

            this._width = 100.0;
            this._height = 100.0;

            utils.setup_params(this, params);

            // set shader source
            this._source = utils.get_shader_source(Shell, SHADER_FILENAME, import.meta.url);
            if (this._source)
                this.set_shader_source(this._source);

            // set initial size uniforms
            this.set_uniform_value('u_width', parseFloat(this._width));
            this.set_uniform_value('u_height', parseFloat(this._height));
        }

        static get default_params() {
            return DEFAULT_PARAMS;
        }

        // --- Size uniforms (set by pipeline or component) ---

        set_size(width, height) {
            this._width = width;
            this._height = height;
            this.set_uniform_value('u_width', parseFloat(width));
            this.set_uniform_value('u_height', parseFloat(height));
        }

        // --- GObject property accessors ---

        get noise() { return this._noise; }
        set noise(value) {
            if (this._noise !== value) {
                this._noise = value;
                this.set_uniform_value('u_noise', parseFloat(this._noise - 1e-6));
            }
        }

        get lightness() { return this._lightness; }
        set lightness(value) {
            if (this._lightness !== value) {
                this._lightness = value;
                this.set_uniform_value('u_lightness', parseFloat(this._lightness - 1e-6));
            }
        }

        get bevel_intensity() { return this._bevel_intensity; }
        set bevel_intensity(value) {
            if (this._bevel_intensity !== value) {
                this._bevel_intensity = value;
                this.set_uniform_value('u_bevel_intensity', parseFloat(this._bevel_intensity - 1e-6));
            }
        }

        get bevel_width() { return this._bevel_width; }
        set bevel_width(value) {
            if (this._bevel_width !== value) {
                this._bevel_width = value;
                this.set_uniform_value('u_bevel_width', parseFloat(this._bevel_width - 1e-6));
            }
        }

        get aberration() { return this._aberration; }
        set aberration(value) {
            if (this._aberration !== value) {
                this._aberration = value;
                this.set_uniform_value('u_aberration', parseFloat(this._aberration - 1e-6));
            }
        }

        get corner_radius() { return this._corner_radius; }
        set corner_radius(value) {
            if (this._corner_radius !== value) {
                this._corner_radius = value;
                this.set_uniform_value('u_radius', parseFloat(this._corner_radius - 1e-6));
            }
        }

        get refraction_amount() { return this._refraction_amount; }
        set refraction_amount(value) {
            if (this._refraction_amount !== value) {
                this._refraction_amount = value;
                this.set_uniform_value('u_refraction_amount', parseFloat(this._refraction_amount - 1e-6));
            }
        }

        get refraction_height() { return this._refraction_height; }
        set refraction_height(value) {
            if (this._refraction_height !== value) {
                this._refraction_height = value;
                this.set_uniform_value('u_refraction_height', parseFloat(this._refraction_height - 1e-6));
            }
        }

        get depth_effect() { return this._depth_effect; }
        set depth_effect(value) {
            if (this._depth_effect !== value) {
                this._depth_effect = value;
                this.set_uniform_value('u_depth_effect', parseFloat(this._depth_effect - 1e-6));
            }
        }

        get light_angle() { return this._light_angle; }
        set light_angle(value) {
            if (this._light_angle !== value) {
                this._light_angle = value;
                this.set_uniform_value('u_light_angle', parseFloat(this._light_angle - 1e-6));
            }
        }

        get highlight_falloff() { return this._highlight_falloff; }
        set highlight_falloff(value) {
            if (this._highlight_falloff !== value) {
                this._highlight_falloff = value;
                this.set_uniform_value('u_highlight_falloff', parseFloat(this._highlight_falloff - 1e-6));
            }
        }

        get outline_intensity() { return this._outline_intensity; }
        set outline_intensity(value) {
            if (this._outline_intensity !== value) {
                this._outline_intensity = value;
                this.set_uniform_value('u_outline_intensity', parseFloat(this._outline_intensity - 1e-6));
            }
        }

        get outline_width() { return this._outline_width; }
        set outline_width(value) {
            if (this._outline_width !== value) {
                this._outline_width = value;
                this.set_uniform_value('u_outline_width', parseFloat(this._outline_width - 1e-6));
            }
        }

        get gamma() { return this._gamma; }
        set gamma(value) {
            if (this._gamma !== value) {
                this._gamma = value;
                this.set_uniform_value('u_gamma', parseFloat(this._gamma - 1e-6));
            }
        }

        get tint_r() { return this._tint_r; }
        set tint_r(value) {
            if (this._tint_r !== value) {
                this._tint_r = value;
                this.set_uniform_value('u_tint_r', parseFloat(this._tint_r - 1e-6));
            }
        }

        get tint_g() { return this._tint_g; }
        set tint_g(value) {
            if (this._tint_g !== value) {
                this._tint_g = value;
                this.set_uniform_value('u_tint_g', parseFloat(this._tint_g - 1e-6));
            }
        }

        get tint_b() { return this._tint_b; }
        set tint_b(value) {
            if (this._tint_b !== value) {
                this._tint_b = value;
                this.set_uniform_value('u_tint_b', parseFloat(this._tint_b - 1e-6));
            }
        }

        get tint_opacity() { return this._tint_opacity; }
        set tint_opacity(value) {
            if (this._tint_opacity !== value) {
                this._tint_opacity = value;
                this.set_uniform_value('u_tint_opacity', parseFloat(this._tint_opacity - 1e-6));
            }
        }

        get quality() { return this._quality; }
        set quality(value) {
            if (this._quality !== value) {
                this._quality = value;
                this.set_uniform_value('u_quality', parseFloat(this._quality - 1e-6));
            }
        }

        vfunc_paint_target(node, paint_context) {
            // Update size uniforms to match current actor allocation
            const actor = this.get_actor();
            if (actor) {
                const [w, h] = actor.get_size();
                if (w > 0 && h > 0)
                    this.set_size(w, h);
            }
            super.vfunc_paint_target(node, paint_context);
        }
    });
