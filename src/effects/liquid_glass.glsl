uniform sampler2D tex;

// Configurable Uniforms
uniform float u_noise;
uniform float u_lightness;       // EV-based exposure adjustment
uniform float u_bevel_intensity;
uniform float u_bevel_width;
uniform float u_aberration;

// Refraction Uniforms
uniform float u_refraction_height;  // Fraction of min(halfSize) where refraction covers (0.0–1.0)
uniform float u_refraction_amount;  // Warp magnitude (negated internally)
uniform float u_depth_effect;       // Center-biased warp (0.0–1.0)

// Highlight Uniforms
uniform float u_light_angle;        // Light direction in radians
uniform float u_highlight_falloff;  // Edge glow concentration exponent

// Outline Uniforms
uniform float u_outline_intensity;  // Opacity of glass edge outline (0.0–1.0)
uniform float u_outline_width;      // Width of outline in pixels

// Color Uniforms
uniform float u_gamma;              // Gamma correction power

// Tint Uniforms
uniform float u_tint_r;
uniform float u_tint_g;
uniform float u_tint_b;
uniform float u_tint_opacity;

// Sizing Uniforms (set by GJS)
uniform float u_width;
uniform float u_height;
uniform float u_radius;

// Quality tier (0.0=Lite, 1.0=Standard, 2.0=Full)
uniform float u_quality;

// Constants for noise hash
float PHI = 1.61803398874989484820459;
float SEED = 24.0;

// ============================================================
// Utility Functions
// ============================================================

// Procedural noise (same algorithm as blur-my-shell noise.glsl)
float noise_gen(in vec2 xy) {
    float r = fract(tan(distance(xy * PHI, xy) * SEED) * xy.x);
    return r != r ? 0.0 : r;
}

// Custom smoothstep (for GLSL 1.10 compat)
float smooth_step(float edge0, float edge1, float x) {
    float t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
}

// ============================================================
// SDF Functions (from Backdrop/AndroidLiquidGlass)
// ============================================================

// SDF distance to rounded rect (centered at origin)
float sdRoundedRect(vec2 coord, vec2 halfSize, float radius) {
    vec2 cornerCoord = abs(coord) - (halfSize - vec2(radius));
    float outside = length(max(cornerCoord, 0.0)) - radius;
    float inside = min(max(cornerCoord.x, cornerCoord.y), 0.0);
    return outside + inside;
}

// Analytical gradient of the SDF (normalized direction of steepest ascent)
vec2 gradSdRoundedRect(vec2 coord, vec2 halfSize, float radius) {
    vec2 cornerCoord = abs(coord) - (halfSize - vec2(radius));
    if (cornerCoord.x >= 0.0 || cornerCoord.y >= 0.0) {
        return sign(coord) * normalize(max(cornerCoord, 0.0));
    } else {
        float gradX = step(cornerCoord.y, cornerCoord.x);
        return sign(coord) * vec2(gradX, 1.0 - gradX);
    }
}

// Hemispherical lens displacement profile (upper semicircle arc)
// Zero at center, maximum at edge. More physically accurate than quadratic.
float circleMap(float x) {
    return 1.0 - sqrt(1.0 - x * x);
}

// ============================================================
// Main Fragment Shader
// ============================================================

void main() {
    vec2 uv = cogl_tex_coord_in[0].st;
    vec2 pixel_pos = uv * vec2(u_width, u_height);
    vec2 halfSize = vec2(u_width, u_height) * 0.5;
    vec2 centeredCoord = pixel_pos - halfSize;

    int quality = int(u_quality);

    // SDF distance (negative = inside)
    float sd = sdRoundedRect(centeredCoord, halfSize, u_radius);

    // Start with the original UV
    vec2 sample_uv = uv;

    // Gradient radius clamped to avoid artifacts at sharp corners
    float gradRadius = min(u_radius * 1.5, min(halfSize.x, halfSize.y));

    // Base gradient points outwards from center
    vec2 base_grad = gradSdRoundedRect(centeredCoord, halfSize, gradRadius);

    // Displacement amount and direction (used by refraction AND chromatic aberration)
    vec2 warp = vec2(0.0);

    // ================================================================
    // Layer 0: SDF-Based Refraction Warp (quality >= 1)
    // ================================================================
    if (quality >= 1) {
        // Compute refractionHeight in pixels relative to the smallest half-dimension
        float minHalf = min(halfSize.x, halfSize.y);
        float refractionHeight_px = u_refraction_height * minHalf;

        // Only warp pixels inside the shape and within refractionHeight of the edge
        if (sd < 0.0 && refractionHeight_px > 0.0) {
            float inner_dist = -sd;  // positive distance from edge inward

            if (inner_dist < refractionHeight_px) {
                // Displacement strength: hemispherical falloff from edge (0.0 to 1.0)
                float d_unit = circleMap(1.0 - inner_dist / refractionHeight_px);
                
                // Scale displacement by refraction_amount AND the bevel/bump height in pixels
                float d_px = d_unit * u_refraction_amount * refractionHeight_px;

                // Direction: SDF gradient + depth effect
                vec2 warp_grad = base_grad;
                if (u_depth_effect > 0.001) {
                    warp_grad = normalize(
                        warp_grad + u_depth_effect * normalize(centeredCoord)
                    );
                }

                // Warp applied in pixel space
                warp = d_px * warp_grad;
            }
        }
    }

    // Convert pixel warp to UV
    vec2 warp_uv = warp / vec2(u_width, u_height);
    // Subtract warp to magnify the center of the lens (convex)
    sample_uv = clamp(uv - warp_uv, vec2(0.001), vec2(0.999));

    // ================================================================
    // Layer 1: Chromatic Aberration
    // ================================================================
    vec4 base = texture2D(tex, sample_uv);
    vec3 color = base.rgb;

    if (quality >= 2 && u_aberration > 0.001 && length(warp_uv) > 0.0001) {
        // === Full Quality: 7-sample spectral dispersion ===
        // Backdrop logic: dispersion scales with the refraction warp!
        float position_factor = abs((centeredCoord.x * centeredCoord.y) / (halfSize.x * halfSize.y));
        float dispersionIntensity = u_aberration * position_factor * 10.0;
        
        vec2 dispersedCoordUV = warp_uv * dispersionIntensity;

        vec4 spectral = vec4(0.0);

        // Red (far positive dispersion)
        vec4 s_red = texture2D(tex, clamp(sample_uv + dispersedCoordUV, vec2(0.001), vec2(0.999)));
        spectral.r += s_red.r / 3.5;
        spectral.a += s_red.a / 7.0;

        // Orange (2/3 positive)
        vec4 s_orange = texture2D(tex, clamp(sample_uv + dispersedCoordUV * (2.0 / 3.0), vec2(0.001), vec2(0.999)));
        spectral.r += s_orange.r / 3.5;
        spectral.g += s_orange.g / 7.0;
        spectral.a += s_orange.a / 7.0;

        // Yellow (1/3 positive)
        vec4 s_yellow = texture2D(tex, clamp(sample_uv + dispersedCoordUV * (1.0 / 3.0), vec2(0.001), vec2(0.999)));
        spectral.r += s_yellow.r / 3.5;
        spectral.g += s_yellow.g / 3.5;
        spectral.a += s_yellow.a / 7.0;

        // Green (center)
        spectral.g += base.g / 3.5;
        spectral.a += base.a / 7.0;

        // Cyan (1/3 negative)
        vec4 s_cyan = texture2D(tex, clamp(sample_uv - dispersedCoordUV * (1.0 / 3.0), vec2(0.001), vec2(0.999)));
        spectral.g += s_cyan.g / 3.5;
        spectral.b += s_cyan.b / 3.0;
        spectral.a += s_cyan.a / 7.0;

        // Blue (2/3 negative)
        vec4 s_blue = texture2D(tex, clamp(sample_uv - dispersedCoordUV * (2.0 / 3.0), vec2(0.001), vec2(0.999)));
        spectral.b += s_blue.b / 3.0;
        spectral.a += s_blue.a / 7.0;

        // Purple (far negative)
        vec4 s_purple = texture2D(tex, clamp(sample_uv - dispersedCoordUV, vec2(0.001), vec2(0.999)));
        spectral.r += s_purple.r / 7.0;
        spectral.b += s_purple.b / 3.0;
        spectral.a += s_purple.a / 7.0;

        color = spectral.rgb;

    } else if (quality >= 1 && u_aberration > 0.001 && length(warp_uv) > 0.0001) {
        // === Standard Quality: 2-sample RGB split fallback ===
        float position_factor = abs((centeredCoord.x * centeredCoord.y) / (halfSize.x * halfSize.y));
        float dispersionIntensity = u_aberration * position_factor * 10.0;
        vec2 dispersedCoordUV = warp_uv * dispersionIntensity;
        
        vec2 uv_r = clamp(sample_uv + dispersedCoordUV, vec2(0.001), vec2(0.999));
        vec2 uv_b = clamp(sample_uv - dispersedCoordUV, vec2(0.001), vec2(0.999));

        color.r = texture2D(tex, uv_r).r;
        color.b = texture2D(tex, uv_b).b;
    }

    // ================================================================
    // Layer 2: Frosted Noise (quality >= 1)
    // ================================================================
    if (quality >= 1 && u_noise > 0.001) {
        float grain = noise_gen(gl_FragCoord.xy);
        color = mix(color, color * (1.0 - grain * 0.3), u_noise);
    }

    // ================================================================
    // Layer 3: Glass Outline (SDF edge band)
    // ================================================================
    if (u_outline_intensity > 0.001 && u_outline_width > 0.0) {
        // Anti-aliased band centered on the SDF edge (sd = 0)
        // inner_edge: fade in from inside, outer_edge: fade out at outside
        float outline_alpha = smooth_step(-u_outline_width, -u_outline_width * 0.5, sd)
                            * smooth_step(u_outline_width * 0.25, 0.0, sd);
        color = mix(color, vec3(1.0), outline_alpha * u_outline_intensity);
    }

    // ================================================================
    // Layer 4: Directional Highlight (quality >= 1)
    // ================================================================
    if (quality >= 1 && u_bevel_intensity > 0.001 && sd < 0.0) {
        float inner_dist = -sd;

        // Only apply highlight within the bevel band
        if (inner_dist < u_bevel_width * 2.0 && u_bevel_width > 0.0) {
            vec2 lightDir = vec2(cos(u_light_angle), sin(u_light_angle));
            
            // Alignment with light direction
            float alignment = dot(base_grad, lightDir);

            // Lit edge
            float intensity = pow(max(alignment, 0.0), u_highlight_falloff);
            
            // Subtle ambient specular on the dark edge (optional)
            intensity += 0.2 * pow(max(-alignment, 0.0), u_highlight_falloff);

            // Fade out from absolute edge (1.0) towards the inside (0.0)
            float rim_mask = smooth_step(u_bevel_width * 2.0, 0.0, inner_dist);

            color += vec3(intensity * rim_mask * u_bevel_intensity);
        }
    }

    // ================================================================
    // Layer 5: Color Enhancement (always active)
    // Ported from Backdrop: vibrancy + EV exposure + gamma
    // ================================================================

    // Vibrancy: saturation × 1.5 via luma-aware matrix
    float luminance = dot(color, vec3(0.2126, 0.7152, 0.0722));
    color = mix(vec3(luminance), color, 1.5);

    // EV-based exposure (u_lightness as EV adjustment)
    if (abs(u_lightness) > 0.001) {
        float exposure_scale = pow(2.0, u_lightness / 2.2);
        color *= exposure_scale;
    }

    // Gamma correction
    if (abs(u_gamma - 1.0) > 0.001) {
        color = pow(max(color, vec3(0.0)), vec3(u_gamma));
    }

    // Tint overlay
    vec3 tint = vec3(u_tint_r, u_tint_g, u_tint_b);
    color = mix(color, tint, u_tint_opacity);

    cogl_color_out = vec4(color, base.a);
}
