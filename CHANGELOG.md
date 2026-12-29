# Changelog

## 1.1.1

- NumberInput now edits currency as a localized number without the currency symbol, grouping or display-only zeros. Enter or leaving the control restores the currency format.
- Home and End move the caret during currency editing, including when bounds are set. Arrow keys and step buttons retain their existing behavior.
- Pasted currency amounts are checked before updating the model. Misplaced symbols and excess fractional digits report an invalid input detail and leave the accepted amount intact.
