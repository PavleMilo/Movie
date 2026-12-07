# Frontend & UI Workflow

Whenever building or editing any UI, CSS, or frontend components, follow this exact sequence:

1. **Design Tokens:** Read `DESIGN.md` in the project root first. Strictly use its color palette, typography, spacing, and subtle shadow/motion rules. Do not invent gradients or new fonts.
2. **Anti-Slop Audit:** Before finishing any UI task, load and run the `@avoid-ai-design` skill against the modified files to strip out neon gradients, generic card grids, `Inter` font defaults, and over-the-top glow effects.
3. **Visual Check:** If a local dev server is running, use `@agent-browser` to open the page, inspect the rendered layout for visual bugs, and fix them before responding.
