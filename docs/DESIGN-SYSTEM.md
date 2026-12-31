# Shared visual system

## Design intent

Spacegram and TELEPORA share a visual language without sharing product identity or runtime dependencies. The interface uses a graphite foundation, signal-lime primary actions, restrained lavender accents, high-contrast text and compact rounded surfaces.

## Tokens

| Token | Value | Use |
|---|---|---|
| Background | `#0d0d12` | Application canvas |
| Surface | `#15151d` | Cards, panels and inputs |
| Surface 2 | `#1b1b25` | Hover and selected navigation |
| Border | `#292934` | Dividers and control outlines |
| Text | `#f5f4f8` | Primary content |
| Muted | `#9393a3` | Metadata and secondary copy |
| Accent | `#c7f36b` | Primary actions and active state |
| Accent 2 | `#a9df45` | Accent gradient |
| Purple | `#a99aff` | Secondary visual accent |
| Danger | `#ff7c91` | Destructive and error states |

## Interaction requirements

- Every interactive control must have a visible focus state.
- Use semantic buttons, links, labels and form controls.
- Preserve readable contrast and avoid communicating state by colour alone.
- Respect reduced-motion preferences.
- Keep the mobile navigation usable at 360 CSS pixels and wider.
- Use the same tokens while allowing each product to retain its own information architecture.

## Product boundaries

- **Spacegram** remains a communication-first workspace: channels, conversations, members and persisted messages.
- **TELEPORA** remains a social-first platform: identity, publishing, discovery, communities and creator experiences.
- Shared styling does not imply shared accounts, databases, deployment, APIs or cross-product data access.
