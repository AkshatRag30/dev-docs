# Dark mode primary button: handoff for the main website (webui)

Paste this whole file to Claude in the webui repo and ask it to make the webui primary button match in dark mode.

## Goal

Make the webui's primary button look the same in dark mode as the marketplace's `PrimaryButton`. In light mode nothing changes. In dark mode the solid blue button (and the red "danger" button) becomes a **see-through tint with a thin 1px border**, keeping the button's cut-corner shape.

Source of truth in the marketplace repo:

* `src/design-system/primitives/buttons/primary-button/Primarybutton.module.scss` (the button styles)
* `src/design-system/styles/tokens.scss`, the `:root[data-theme='dark']` block (the colours)
* Figma file `hq6HmB04UFUlFiJp9f9eGv`: node `128:19203` (blue "Manage" button, dark) and `128:19191` (red "Disconnect" button, dark)

## What it looks like

| State | Blue (primary) | Red (danger) |
|---|---|---|
| Fill | `rgba(38, 57, 237, 0.19)` | `rgba(255, 0, 0, 0.27)` |
| Fill on hover | `rgba(38, 57, 237, 0.32)` | `rgba(255, 0, 0, 0.38)` |
| Fill when pressed | `rgba(38, 57, 237, 0.12)` | `rgba(255, 0, 0, 0.18)` |
| 1px border | `rgba(38, 57, 237, 0.55)` | `#ff0000` |
| Border on hover | `#2639ed` | `#ff0000` |
| Text | white `#ffffff` | white `#ffffff` |

Only the base fill and base border are from Figma. Hover and pressed are our own choices (Figma doesn't draw them). No glow or box shadow in dark.

Light mode (unchanged, for reference): solid `#2639ED` fill, white text, a 1px shell around it, a blue glow on hover.

## How dark mode is switched

The marketplace sets `data-theme="dark"` on `<html>` and every dark rule is scoped under `:root[data-theme='dark']`. If webui switches dark mode another way (a `.dark` class on `<html>` or `body`, or `prefers-color-scheme`), use that selector instead of `:root[data-theme='dark']` everywhere below.

## Why it needs pseudo-elements (important)

The button is cut with `clip-path` (45° corners, a bigger cut top right), so a normal CSS `border` can't follow the shape. In light mode the marketplace fakes the border: the button itself is a solid colour and an opaque `::before`, inset by 1px, sits on top, so 1px of the button shows around it.

That trick fails in dark mode because the fill is see-through: the solid shell would show through it. So in dark:

* `::before` draws only the **fill**, clipped to the shape inset by 1px.
* `::after` draws only the **border**, as a 1px ring: the outer shape minus the inner shape, using `polygon(evenodd, ...)`.
* The button's own background becomes `transparent`.

On a 45° edge a 1px inset moves each corner point about 0.41px (√2 − 1) further along the straight edge, which is why the functions below add 0.41px.

## Shape

Default size: the three small corners are cut 10px and the top-right corner 20px. Small size (`.sm`, and every size on phones): 7px and 14px.

```scss
$clip: polygon(10px 0%, calc(100% - 20px) 0%, 100% 20px, 100% calc(100% - 10px),
  calc(100% - 10px) 100%, 10px 100%, 0% calc(100% - 10px), 0% 10px);

$clip-sm: polygon(7px 0%, calc(100% - 14px) 0%, 100% 14px, 100% calc(100% - 7px),
  calc(100% - 7px) 100%, 7px 100%, 0% calc(100% - 7px), 0% 7px);
```

If webui's button has a different shape, keep the technique and change the numbers: `$a` = the small corner cut, `$b` = the top-right cut.

## 1. Colour tokens (add to the dark theme block)

```scss
:root[data-theme='dark'] {
  // Primary button, dark only (Figma 128:19203 blue, 128:19191 red)
  --color-button-primary-fill: rgba(38, 57, 237, 0.19);
  --color-button-primary-fill-hover: rgba(38, 57, 237, 0.32); // no hover in Figma
  --color-button-primary-fill-active: rgba(38, 57, 237, 0.12);
  --color-button-primary-border: rgba(38, 57, 237, 0.55);
  --color-button-primary-border-hover: #2639ed;
  --color-button-danger-fill: rgba(255, 0, 0, 0.27);
  --color-button-danger-fill-hover: rgba(255, 0, 0, 0.38);
  --color-button-danger-fill-active: rgba(255, 0, 0, 0.18);
  --color-button-danger-border: #ff0000;
}
```

These have no light values; they're only used inside the dark rules.

## 2. Shape functions and the tint mixin (top of the button's SCSS file)

Needs Dart Sass (`@use 'sass:list'` must be the first line of the file).

```scss
@use 'sass:list';

// Inner shape: the outline inset by 1px.
@function pb-inner-points($a, $b) {
  $e: 0.41px;
  @return (#{$a + $e} 1px, calc(100% - #{$b + $e}) 1px, calc(100% - 1px) #{$b + $e},
    calc(100% - 1px) calc(100% - #{$a + $e}), calc(100% - #{$a + $e}) calc(100% - 1px),
    #{$a + $e} calc(100% - 1px), 1px calc(100% - #{$a + $e}), 1px #{$a + $e});
}

// Outer shape: the button's own outline.
@function pb-outer-points($a, $b) {
  @return ($a 0%, calc(100% - #{$b}) 0%, 100% $b, 100% calc(100% - #{$a}),
    calc(100% - #{$a}) 100%, $a 100%, 0% calc(100% - #{$a}), 0% $a);
}

@function pb-inner($a, $b) {
  @return polygon(#{list.join(pb-inner-points($a, $b), (), comma)});
}

// Outer path back to its start, then the inner path back to its start:
// the joining edges overlap, so evenodd leaves exactly the 1px ring.
@function pb-ring($a, $b) {
  $outer: pb-outer-points($a, $b);
  $inner: pb-inner-points($a, $b);
  $points: list.join(
    list.join($outer, (list.nth($outer, 1),), comma),
    list.join($inner, (list.nth($inner, 1),), comma),
    comma
  );
  @return polygon(evenodd, #{$points});
}

// Dark look: see-through fill (::before) plus a 1px ring (::after).
@mixin pb-tinted($fill, $fill-hover, $fill-active, $border, $border-hover) {
  background: transparent;
  color: #ffffff;

  &::before {
    inset: 0;
    clip-path: var(--pb-inner);
    background: $fill;
    box-shadow: none;
  }

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 0;
    clip-path: var(--pb-ring);
    background: $border;
    pointer-events: none;
    transition: background 0.3s ease;
  }

  &:not(.disabled):hover::before {
    background: $fill-hover;
    box-shadow: none;
  }

  &:not(.disabled):hover::after {
    background: $border-hover;
  }

  &:not(.disabled):active::before {
    background: $fill-active;
    box-shadow: none;
  }
}
```

## 3. On the button itself

The button needs `position: relative`, its label above the pseudo-elements (`> * { position: relative; z-index: 1; }`, or wrap the text in a span), and the two shape variables per size:

```scss
.button {
  --pb-inner: #{pb-inner(10px, 20px)};
  --pb-ring: #{pb-ring(10px, 20px)};
  position: relative;
  // ...existing light styles, including ::before as the light fill...

  &.sm {
    --pb-inner: #{pb-inner(7px, 14px)};
    --pb-ring: #{pb-ring(7px, 14px)};
  }

  // Phones use the small shape at every size (adjust the breakpoint to webui's).
  @media (max-width: 767px) {
    --pb-inner: #{pb-inner(7px, 14px)};
    --pb-ring: #{pb-ring(7px, 14px)};
  }

  // Dark: LAST inside the rule, so it outranks the light hover, active and
  // mobile rules above (which is why the mixin repeats hover and active).
  :global(:root[data-theme='dark']) & {
    // Only the plain blue button. Every other variant keeps its light look in dark.
    &:not(.transparent):not(.dark):not(.green):not(.charcoal):not(.error):not(.disabled):not(.solidInDark) {
      @include pb-tinted(
        var(--color-button-primary-fill),
        var(--color-button-primary-fill-hover),
        var(--color-button-primary-fill-active),
        var(--color-button-primary-border),
        var(--color-button-primary-border-hover)
      );
    }

    &.error {
      @include pb-tinted(
        var(--color-button-danger-fill),
        var(--color-button-danger-fill-hover),
        var(--color-button-danger-fill-active),
        var(--color-button-danger-border),
        var(--color-button-danger-border)
      );
    }
  }
}
```

Notes on that block:

* `:global(...)` is for CSS Modules. In a plain (global) stylesheet write `:root[data-theme='dark'] .button { ... }` instead.
* The marketplace writes this with its `@include dark { ... }` mixin, which compiles to the same `:root[data-theme='dark'] .button` selector.
* The variant class names (`transparent`, `dark`, `green`, `charcoal`, `error`, `disabled`, `solidInDark`) are the marketplace's. Map them to webui's own: only the main blue button and the red danger button get the tint; secondary, outline, dark, disabled and any other variant stay as they are in light.
* `solidInDark` is an opt-out for a blue button sitting on a blue brand banner, where a see-through tint would vanish; it keeps the solid light look there. Add an equivalent only if webui has buttons on blue banners.
* A disabled blue button keeps its light disabled look (grey) in dark.

## Checklist

1. Light mode looks exactly as before.
2. Dark mode: the blue button is a faint blue tint with a thin blue border that follows all the cut corners, white text, no glow. Hover: stronger tint, solid `#2639ed` border. Pressed: lighter tint.
3. Dark mode: the red button is a red tint with a solid red border.
4. Check the default and small sizes, and phone width (small shape), on the page background and on a card background.
5. Disabled, secondary and other variants are unchanged in dark.
