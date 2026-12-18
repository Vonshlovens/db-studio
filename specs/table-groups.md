# Table Groups

## Purpose

Allow users to organize related tables into logical groups for better visual organization and schema comprehension.

## Concepts

### Table Group

- A named collection of tables
- Visual boundary on canvas
- Tables can belong to zero or one group
- Maps to DBML `TableGroup` syntax

## Live PostgreSQL schema map

The read-only browser uses the same `TableGroup` model as the diagram editor, independently of DBML and saved diagrams. The interactions below this section describe the diagram editor. For the live map:

- Use **New group** to name a group, choose a color and check tables or views. The first unused palette color is suggested. Names must be unique within the schema, ignoring case.
- Click a group label or the sidebar pencil to rename, recolor, change members, or dissolve the group. Checking a table from another group moves it on save. Empty groups disappear. No table or row changes in PostgreSQL.
- The sidebar lists members alphabetically under collapsible group names, then ungrouped tables. Searching reveals matching tables even in collapsed groups. Focus a group to frame its members on the map.
- Colors identify groups on the map, minimap and sidebar. Ungrouped tables are neutral. If a single group boundary would enclose unrelated cards, show separate labeled frames for its members instead.
- Drag a label to move all members or a table to move just that card. Neither dragging nor resetting the view changes membership. Grouping does not rearrange tables.
- Save names, colors and member IDs in this browser per connection, schema and signed-in user. Ignore missing members. If storage is unavailable, grouping still works for the current page.

## Visual Representation

### Group Container

- Rounded rectangle encompassing member tables
- Group name as header/label
- Distinct background color (user-selectable or auto-assigned)
- Subtle border to define boundary

### Behavior

- Container auto-resizes to fit member tables
- Padding around tables within group
- Groups can overlap (z-order management)

## Interactions

### Creating Groups

- Select multiple tables → "Create Group"
- Right-click → "Add to new group"
- Drag table into existing group container

### Managing Groups

- Rename group (click on header)
- Change group color
- Dissolve group (ungroup tables)
- Remove table from group (drag out or context menu)

### Moving Groups

- Drag group header to move entire group
- All member tables move together
- Individual tables can still be repositioned within group

## DBML Integration

### Import

```dbml
TableGroup ecommerce {
  users
  orders
  products
}
```

Tables in the group are visually grouped on import.

### Export

Groups are exported as DBML `TableGroup` blocks.

## Ungrouped Tables

- Tables not in any group appear freely on canvas
- Optional: "Ungrouped" pseudo-group in sidebar list

## Group List Panel

- Sidebar showing all groups
- Click to focus/zoom to group
- Drag tables between groups
- Collapse/expand group contents
