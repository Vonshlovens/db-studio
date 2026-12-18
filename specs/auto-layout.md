# Auto Layout

## Purpose

Automatically arrange tables on the canvas using predefined algorithms to reduce manual organization effort.

## PostgreSQL schema map

- **Auto arrange** lays out all tables and views in the current schema. It is available only on a nonempty map. The initial catalog layout stays unchanged until requested.
- Use the adjacent menu to apply a different layout or spacing (compact, standard, spacious). The default follows foreign keys from referenced tables to their children, left to right. Top to bottom and an alphabetical grid are also available.
- Use actual card heights. Keep connected tables together, pack disconnected sets and standalone tables into rows, and frame the result at up to 100% zoom within the map's zoom limits. Cycles, self-references and composite keys must not duplicate or hide tables.
- Keep manual dragging, navigation, selection, colors and sidebar order intact. Undo restores the previous positions and viewport. Reset view restores the original catalog layout and clears undo.
- Like dragging, this is local to the open map. No database writes, saved diagrams, or grouping data are required. Group-based layout, partial layout and the other editor features below are separate work.

## Layout Algorithms

### Snowflake

- Central fact table(s) in the middle
- Dimension tables radiating outward
- Good for star/snowflake schema patterns
- Considers foreign key relationships to determine centrality

```
        ┌───┐
        │ D │
        └─┬─┘
    ┌───┐ │ ┌───┐
    │ D ├─┼─┤ D │
    └───┘ │ └───┘
        ┌─┴─┐
        │ F │  (Fact)
        └─┬─┘
    ┌───┐ │ ┌───┐
    │ D ├─┼─┤ D │
    └───┘   └───┘
```

### Hierarchical (Top-Down)

- Root tables at top
- Child tables flow downward
- Good for tree-like structures

### Force-Directed

- Physics simulation
- Related tables attract
- Unrelated tables repel
- Results in organic clustering

### Grid

- Simple row/column arrangement
- Alphabetical or by group
- Uniform spacing

### By Group

- Groups arranged as blocks
- Tables within group auto-arranged
- Groups positioned to minimize cross-group relation lines

## User Controls

### Trigger Layout

- Button: "Auto Layout"
- Dropdown to select algorithm
- Keyboard shortcut

### Options

- Spacing between tables
- Direction (top-down, left-right) for hierarchical
- Whether to respect existing groups

### Partial Layout

- Apply layout to selected tables only
- "Re-layout this group"

## Behavior

### Non-Destructive

- Layout is a suggestion
- User can manually adjust after auto-layout
- Undo available

### Animation

- Smooth transition from current positions to new positions
- Option to skip animation

## Relation-Aware

All algorithms should:

- Minimize edge crossings where possible
- Keep highly-connected tables closer
- Respect relation cardinality for positioning hints
