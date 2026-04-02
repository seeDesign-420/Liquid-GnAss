import { NativeDynamicBlurEffect } from '../effects/native_dynamic_gaussian_blur.js';
import { NativeStaticBlurEffect } from '../effects/native_static_gaussian_blur.js';
import { GaussianBlurEffect } from '../effects/gaussian_blur.js';
import { MonteCarloBlurEffect } from '../effects/monte_carlo_blur.js';
import { ColorEffect } from '../effects/color.js';
import { NoiseEffect } from '../effects/noise.js';
import { CornerEffect } from '../effects/corner.js';
import { DownscaleEffect } from './downscale.js';
import { UpscaleEffect } from './upscale.js';
import { PixelizeEffect } from './pixelize.js';
import { DerivativeEffect } from './derivative.js';
import { RgbToHslEffect } from './rgb_to_hsl.js';
import { HslToRgbEffect } from './hsl_to_rgb.js';
import { LiquidGlassEffect } from './liquid_glass.js';

// We do in this way because I've not found another way to store our preferences in a dictionnary
// while calling `gettext` on it while in preferences. Not so pretty, but works.
export function get_effects_groups(_ = _ => "") {
    return {
        blur_effects: {
            name: _("Blur effects"),
            contains: [
                "native_static_gaussian_blur",
                "gaussian_blur",
                "monte_carlo_blur"
            ]
        },
        texture_effects: {
            name: _("Texture effects"),
            contains: [
                "downscale",
                "upscale",
                "pixelize",
                "derivative",
                "noise",
                "color",
                "rgb_to_hsl",
                "hsl_to_rgb",
                "liquid_glass"
            ]
        },
        shape_effects: {
            name: _("Shape effects"),
            contains: [
                "corner"
            ]
        }
    };
};

export function get_supported_effects(_ = () => "") {
    return {
        native_dynamic_gaussian_blur: {
            class: NativeDynamicBlurEffect
        },

        native_static_gaussian_blur: {
            class: NativeStaticBlurEffect,
            name: _("Native gaussian blur"),
            description: _("An optimized blur effect that smoothly blends pixels within a given radius."),
            is_advanced: false,
            editable_params: {
                unscaled_radius: {
                    name: _("Radius"),
                    description: _("The intensity of the blur effect."),
                    type: "float",
                    min: 0.,
                    max: 100.,
                    increment: 1.0,
                    big_increment: 10.,
                    digits: 0
                },
                brightness: {
                    name: _("Brightness"),
                    description: _("The brightness of the blur effect, a high value might make the text harder to read."),
                    type: "float",
                    min: 0.,
                    max: 1.,
                    increment: 0.01,
                    big_increment: 0.1,
                    digits: 2
                },
            }
        },

        gaussian_blur: {
            class: GaussianBlurEffect,
            name: _("Gaussian blur (advanced effect)"),
            description: _("A blur effect that smoothly blends pixels within a given radius. This effect is more precise, but way less optimized."),
            is_advanced: true,
            editable_params: {
                radius: {
                    name: _("Radius"),
                    description: _("The intensity of the blur effect. The bigger it is, the slower it will be."),
                    type: "float",
                    min: 0.,
                    max: 100.,
                    increment: .1,
                    big_increment: 10.,
                    digits: 1
                },
                brightness: {
                    name: _("Brightness"),
                    description: _("The brightness of the blur effect, a high value might make the text harder to read."),
                    type: "float",
                    min: 0.,
                    max: 1.,
                    increment: 0.01,
                    big_increment: 0.1,
                    digits: 2
                },
            }
        },

        monte_carlo_blur: {
            class: MonteCarloBlurEffect,
            name: _("Monte Carlo blur"),
            description: _("A blur effect that mimics a random walk, by picking pixels further and further away from its origin and mixing them all together."),
            is_advanced: false,
            editable_params: {
                radius: {
                    name: _("Radius"),
                    description: _("The maximum travel distance for each step in the random walk. A higher value will make the blur more randomized."),
                    type: "float",
                    min: 0.,
                    max: 10.,
                    increment: 0.01,
                    big_increment: 0.1,
                    digits: 2
                },
                iterations: {
                    name: _("Iterations"),
                    description: _("The number of iterations. The more there are, the smoother the blur is."),
                    type: "integer",
                    min: 0,
                    max: 50,
                    increment: 1
                },
                brightness: {
                    name: _("Brightness"),
                    description: _("The brightness of the blur effect, a high value might make the text harder to read."),
                    type: "float",
                    min: 0.,
                    max: 1.,
                    increment: 0.01,
                    big_increment: 0.1,
                    digits: 2
                },
                use_base_pixel: {
                    name: _("Use base pixel"),
                    description: _("Whether or not the original pixel is counted for the blur. If it is, the image will be more legible."),
                    type: "boolean"
                },
                prefer_closer_pixels: {
                    name: _("Prefer closer pixels"),
                    description: _("Whether or not the pixels that are closer to the original pixel will have more weight."),
                    type: "boolean"
                }
            }
        },

        color: {
            class: ColorEffect,
            name: _("Color"),
            description: _("An effect that blends a color into the pipeline."),
            is_advanced: false,
            // TODO make this RGB + blend
            editable_params: {
                color: {
                    name: _("Color"),
                    description: _("The color to blend in. The blending amount is controled by the opacity of the color."),
                    type: "rgba"
                },
                blend_mode: {
                    name: _("Blend mode"),
                    description: _("How the color is blended in."),
                    type: "dropdown",
                    options: [
                        _("Normal"),
                        _("Multiply"),
                        _("Screen"),
                        _("Overlay"),
                        _("Darken"),
                        _("Lighten"),
                        _("Plus darker"),
                        _("Plus lighter"),
                        _("Color dodge"),
                        _("Color burn"),
                        _("Hard light"),
                        _("Soft light"),
                        _("Difference"),
                        _("Exclusion"),
                        _("Hue"),
                        _("Saturation"),
                        _("Color"),
                        _("Luminosity")
                    ]
                }
            }
        },

        pixelize: {
            class: PixelizeEffect,
            name: _("Pixelize"),
            description: _("An effect that pixelizes the image."),
            is_advanced: false,
            editable_params: {
                factor: {
                    name: _("Factor"),
                    description: _("How much to scale down the image."),
                    type: "integer",
                    min: 1,
                    max: 50,
                    increment: 1
                },
                downsampling_mode: {
                    name: _("Downsampling mode"),
                    description: _("The downsampling method that is used."),
                    type: "dropdown",
                    options: [
                        _("Boxcar"),
                        _("Triangular"),
                        _("Dirac")
                    ]
                }
            }
        },

        downscale: {
            class: DownscaleEffect,
            name: _("Downscale (advanced effect)"),
            description: _("An effect that downscales the image and put it on the top-left corner."),
            is_advanced: true,
            editable_params: {
                divider: {
                    name: _("Factor"),
                    description: _("How much to scale down the image."),
                    type: "integer",
                    min: 1,
                    max: 50,
                    increment: 1
                },
                downsampling_mode: {
                    name: _("Downsampling mode"),
                    description: _("The downsampling method that is used."),
                    type: "dropdown",
                    options: [
                        _("Boxcar"),
                        _("Triangular"),
                        _("Dirac")
                    ]
                }
            }
        },

        upscale: {
            class: UpscaleEffect,
            name: _("Upscale (advanced effect)"),
            description: _("An effect that upscales the image from the top-left corner."),
            is_advanced: true,
            editable_params: {
                factor: {
                    name: _("Factor"),
                    description: _("How much to scale up the image."),
                    type: "integer",
                    min: 1,
                    max: 50,
                    increment: 1
                }
            }
        },

        derivative: {
            class: DerivativeEffect,
            name: _("Derivative"),
            description: _("Apply a spatial derivative, or a laplacian."),
            is_advanced: false,
            editable_params: {
                operation: {
                    name: _("Operation"),
                    description: _("The mathematical operation to apply."),
                    type: "dropdown",
                    options: [
                        _("1-step derivative"),
                        _("2-step derivative"),
                        _("Laplacian")
                    ]
                }
            }
        },

        noise: {
            class: NoiseEffect,
            name: _("Noise"),
            description: _("An effect that adds a random noise. Prefer the Monte Carlo blur for a more organic effect if needed."),
            is_advanced: false,
            editable_params: {
                noise: {
                    name: _("Noise"),
                    description: _("The amount of noise to add."),
                    type: "float",
                    min: 0.,
                    max: 1.,
                    increment: 0.01,
                    big_increment: 0.1,
                    digits: 2
                },
                lightness: {
                    name: _("Lightness"),
                    description: _("The luminosity of the noise. A setting of '1.0' will make the effect transparent."),
                    type: "float",
                    min: 0.,
                    max: 2.,
                    increment: 0.01,
                    big_increment: 0.1,
                    digits: 2
                }
            }
        },

        rgb_to_hsl: {
            class: RgbToHslEffect,
            name: _("RGB to HSL (advanced effect)"),
            description: _("Converts the image from RGBA colorspace to HSLA."),
            is_advanced: true,
            editable_params: {}
        },

        hsl_to_rgb: {
            class: HslToRgbEffect,
            name: _("HSL to RGB (advanced effect)"),
            description: _("Converts the image from HSLA colorspace to RGBA."),
            is_advanced: true,
            editable_params: {}
        },

        corner: {
            class: CornerEffect,
            name: _("Corner"),
            description: _("An effect that draws corners. Add it last not to have the other effects perturb the corners."),
            is_advanced: false,
            editable_params: {
                radius: {
                    name: _("Radius"),
                    description: _("The radius of the corner. GNOME apps use a radius of 12 px by default."),
                    type: "integer",
                    min: 0,
                    max: 50,
                    increment: 1,
                },
                corners_top: {
                    name: _("Top corners"),
                    description: _("Whether or not to round the top corners."),
                    type: "boolean"
                },
                corners_bottom: {
                    name: _("Bottom corners"),
                    description: _("Whether or not to round the bottom corners."),
                    type: "boolean"
                }
            }
        },

        liquid_glass: {
            class: LiquidGlassEffect,
            name: _("Liquid Glass"),
            description: _("Backdrop-ported liquid glass effect with hemispherical refraction, spectral dispersion, directional highlights, and EV-based color grading."),
            is_advanced: false,
            editable_params: {
                refraction_amount: {
                    name: _("Refraction"),
                    description: _("Convex lens warp magnitude. Higher values create stronger warping of the backdrop."),
                    type: "float",
                    min: 0.,
                    max: 1.,
                    increment: 0.01,
                    big_increment: 0.1,
                    digits: 2
                },
                refraction_height: {
                    name: _("Refraction Coverage"),
                    description: _("Fraction of the surface covered by refraction. 1.0 = full surface, 0.5 = outer half only."),
                    type: "float",
                    min: 0.,
                    max: 1.,
                    increment: 0.01,
                    big_increment: 0.1,
                    digits: 2
                },
                depth_effect: {
                    name: _("Depth Effect"),
                    description: _("Center-biased warp that adds a 3D dome feel on top of edge refraction."),
                    type: "float",
                    min: 0.,
                    max: 1.,
                    increment: 0.01,
                    big_increment: 0.1,
                    digits: 2
                },
                aberration: {
                    name: _("Chromatic Aberration"),
                    description: _("Spectral dispersion strength. At Full quality, produces 7-sample rainbow fringing."),
                    type: "float",
                    min: 0.,
                    max: 0.05,
                    increment: 0.001,
                    big_increment: 0.005,
                    digits: 3
                },
                bevel_intensity: {
                    name: _("Highlight Intensity"),
                    description: _("Brightness of the directional edge highlight."),
                    type: "float",
                    min: 0.,
                    max: 2.,
                    increment: 0.01,
                    big_increment: 0.1,
                    digits: 2
                },
                bevel_width: {
                    name: _("Highlight Width"),
                    description: _("Width of the directional highlight rim in pixels."),
                    type: "float",
                    min: 0.,
                    max: 20.,
                    increment: 0.1,
                    big_increment: 1.0,
                    digits: 1
                },
                light_angle: {
                    name: _("Light Angle"),
                    description: _("Direction of the edge highlight in radians (0=right, π/2=top, π=left, 3π/2=bottom)."),
                    type: "float",
                    min: 0.,
                    max: 6.2832,
                    increment: 0.1,
                    big_increment: 0.785,
                    digits: 2
                },
                highlight_falloff: {
                    name: _("Highlight Falloff"),
                    description: _("How concentrated the highlight is. Higher values create sharper, thinner highlights."),
                    type: "float",
                    min: 0.5,
                    max: 10.,
                    increment: 0.1,
                    big_increment: 1.0,
                    digits: 1
                },
                outline_intensity: {
                    name: _("Outline Intensity"),
                    description: _("Opacity of the glass edge outline. Set to 0 to disable."),
                    type: "float",
                    min: 0.,
                    max: 1.,
                    increment: 0.01,
                    big_increment: 0.1,
                    digits: 2
                },
                outline_width: {
                    name: _("Outline Width"),
                    description: _("Thickness of the glass edge outline in pixels."),
                    type: "float",
                    min: 0.,
                    max: 5.,
                    increment: 0.1,
                    big_increment: 0.5,
                    digits: 1
                },
                noise: {
                    name: _("Noise"),
                    description: _("Amount of frosted grain noise."),
                    type: "float",
                    min: 0.,
                    max: 1.,
                    increment: 0.01,
                    big_increment: 0.1,
                    digits: 2
                },
                lightness: {
                    name: _("Exposure (EV)"),
                    description: _("EV-based exposure adjustment. Negative = darker, positive = brighter."),
                    type: "float",
                    min: -2.,
                    max: 2.,
                    increment: 0.05,
                    big_increment: 0.5,
                    digits: 2
                },
                gamma: {
                    name: _("Gamma"),
                    description: _("Gamma correction. Values below 1.0 brighten shadows, above 1.0 darken midtones."),
                    type: "float",
                    min: 0.1,
                    max: 3.,
                    increment: 0.05,
                    big_increment: 0.5,
                    digits: 2
                },
                corner_radius: {
                    name: _("Corner Radius"),
                    description: _("SDF rounded rect corner radius for the glass shape."),
                    type: "float",
                    min: 0.,
                    max: 50.,
                    increment: 1.0,
                    big_increment: 5.,
                    digits: 0
                },
                tint_r: {
                    name: _("Tint Red"),
                    description: _("Red channel of the surface tint."),
                    type: "float",
                    min: 0.,
                    max: 1.,
                    increment: 0.01,
                    big_increment: 0.1,
                    digits: 2
                },
                tint_g: {
                    name: _("Tint Green"),
                    description: _("Green channel of the surface tint."),
                    type: "float",
                    min: 0.,
                    max: 1.,
                    increment: 0.01,
                    big_increment: 0.1,
                    digits: 2
                },
                tint_b: {
                    name: _("Tint Blue"),
                    description: _("Blue channel of the surface tint."),
                    type: "float",
                    min: 0.,
                    max: 1.,
                    increment: 0.01,
                    big_increment: 0.1,
                    digits: 2
                },
                tint_opacity: {
                    name: _("Tint Opacity"),
                    description: _("Blend strength of the surface tint."),
                    type: "float",
                    min: 0.,
                    max: 1.,
                    increment: 0.01,
                    big_increment: 0.1,
                    digits: 2
                },
                quality: {
                    name: _("Quality"),
                    description: _("Quality tier: 0=Lite (color only), 1=Standard (refraction+noise+highlight), 2=Full (7-sample spectral CA)."),
                    type: "float",
                    min: 0.,
                    max: 2.,
                    increment: 1.,
                    big_increment: 1.,
                    digits: 0
                }
            }
        }
    };
};