# Example Rules

Drop or pick either file in the UI Audit options page (`⚙` in popup header) to test.

## `form-component-rules.json`

6 rules focused on form elements, icons, and images:

| ID | Property | Selector |
|----|----------|----------|
| form-submit-padding | padding | `button[type='submit']` |
| input-border-width | border-width | `input, select, textarea` |
| heading-h2-line-height | line-height | `h2` |
| bare-link-color | color | `a:not([class])` |
| svg-icon-fill | fill | `svg` |
| image-max-width | max-width | `img` |

## `layout-structure-rules.md`

8 rules focused on layout primitives:

| ID | Property | Selector |
|----|----------|----------|
| nav-display-mode | display | `nav` |
| main-min-height | min-height | `main` |
| footer-padding | padding | `footer` |
| list-item-spacing | margin-bottom | `li` |
| table-cell-padding | padding | `td, th` |
| code-block-scroll | overflow-x | `pre` |
| hr-display | display | `hr` |
| form-element-display | display | `form` |

## Expected behavior

- File format auto-detected by extension (`.json`, `.md`, `.properties`).
- Bad fields show validation errors but valid rules still save.
- Saved rules replace `DEFAULT_RULES` on next scan.
- Reset to defaults in the options page clears storage.
