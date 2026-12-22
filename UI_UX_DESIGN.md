# UI/UX Design Specification
## Real-time Project Collaboration App (CollabFlow)

> This document defines the complete UI/UX system using **shadcn/ui**, **Lucide React**, and supporting libraries.
> Follow this strictly for consistent, modern, and polished interface.

---

## 1. Design Goals

- Clean, minimal, and professional (inspired by Linear + Trello + Vercel)
- Fast perceived performance
- Excellent real-time feedback
- Mobile-friendly but desktop-first (Kanban works best on larger screens)
- Consistent spacing, typography, and colors
- Accessible (keyboard + screen reader friendly)

---

## 2. Core UI Libraries

| Library              | Purpose                              | Required |
|----------------------|--------------------------------------|----------|
| **shadcn/ui**        | Main component system                | Yes      |
| **Lucide React**     | Icons                                | Yes      |
| **Tailwind CSS**     | Utility styling                      | Yes      |
| **class-variance-authority (cva)** | Component variants          | Yes (comes with shadcn) |
| **clsx + tailwind-merge** | Class merging                   | Yes      |
| **@dnd-kit/core** + **@dnd-kit/sortable** | Drag & Drop             | Yes      |
| **Sonner**           | Toast notifications                  | Yes      |
| **React Hook Form**  | Forms                                | Yes      |
| **Zod**              | Validation                           | Yes      |
| **TanStack Query**   | Server state                         | Recommended |
| **Zustand**          | Client state (auth, UI)              | Recommended |
| **Framer Motion**    | Subtle animations (optional)         | Optional |

---

## 3. Design Tokens

### 3.1 Colors (Tailwind + CSS Variables)

Use shadcn default theme with slight customization:

```css
:root {
  --background: 0 0% 100%;
  --foreground: 222.2 84% 4.9%;
  --card: 0 0% 100%;
  --card-foreground: 222.2 84% 4.9%;
  --primary: 221.2 83.2% 53.3%;          /* Blue */
  --primary-foreground: 210 40% 98%;
  --secondary: 210 40% 96.1%;
  --muted: 210 40% 96.1%;
  --muted-foreground: 215.4 16.3% 46.9%;
  --accent: 210 40% 96.1%;
  --destructive: 0 84.2% 60.2%;
  --border: 214.3 31.8% 91.4%;
  --ring: 221.2 83.2% 53.3%;
  --radius: 0.75rem;
}
```

**Priority Colors (custom):**
- Urgent / High → `text-red-500` / `bg-red-100`
- Medium → `text-amber-500` / `bg-amber-100`
- Low → `text-emerald-500` / `bg-emerald-100`

**Status Colors:**
- Todo → slate
- In Progress → blue
- Review → violet
- Done → emerald

### 3.2 Typography

- Font: `Inter` (or system-ui as fallback)
- Headings: `font-semibold` or `font-bold`
- Body: `text-sm` / `text-base`
- Muted text: `text-muted-foreground`

### 3.3 Spacing & Radius

- Card radius: `rounded-xl`
- Button radius: `rounded-lg`
- Consistent padding: `p-4`, `p-6`
- Gap between cards: `gap-4` or `gap-6`

### 3.4 Shadows

- Cards: `shadow-sm hover:shadow-md`
- Modals / Drawers: `shadow-lg`
- Soft and subtle only

---

## 4. Recommended shadcn/ui Components

Install these components:

```bash
npx shadcn@latest add button
npx shadcn@latest add input
npx shadcn@latest add label
npx shadcn@latest add textarea
npx shadcn@latest add card
npx shadcn@latest add dialog
npx shadcn@latest add sheet
npx shadcn@latest add dropdown-menu
npx shadcn@latest add avatar
npx shadcn@latest add badge
npx shadcn@latest add select
npx shadcn@latest add separator
npx shadcn@latest add skeleton
npx shadcn@latest add toast
npx shadcn@latest add sonner
npx shadcn@latest add form
npx shadcn@latest add tabs
npx shadcn@latest add tooltip
npx shadcn@latest add scroll-area
npx shadcn@latest add popover
npx shadcn@latest add command
```

---

## 5. Icon System (Lucide React)

Use Lucide icons consistently:

| Action / Element       | Icon                  |
|------------------------|-----------------------|
| Home / Dashboard       | `LayoutDashboard`     |
| Projects               | `FolderKanban`        |
| Add / Create           | `Plus`                |
| Settings               | `Settings`            |
| Profile                | `User`                |
| Logout                 | `LogOut`              |
| Search                 | `Search`              |
| Notifications          | `Bell`                |
| Members                | `Users`               |
| Comments               | `MessageSquare`       |
| Calendar / Due date    | `Calendar`            |
| Priority               | `Flag`                |
| More options           | `MoreHorizontal`      |
| Edit                   | `Pencil`              |
| Delete                 | `Trash2`              |
| Close                  | `X`                   |
| Check / Done           | `Check` / `CheckCircle2` |
| Drag handle            | `GripVertical`        |
| Upload                 | `Upload`              |
| Loader                 | `Loader2` (animate-spin) |

**Rule:** Always import icons from `lucide-react`. Never mix icon libraries.

---

## 6. Page-Level UI Design

### 6.1 Auth Pages (Login / Register)

**Layout:**
- Centered card on soft background (`bg-slate-50`)
- Max width: `max-w-md`
- Logo on top
- Clean form with shadcn `Input` + `Button`
- Link to switch between Login ↔ Register

**Components:**
- `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`
- `Form` (React Hook Form + Zod)
- `Button` (full width)
- `Input` + `Label`

**UX Notes:**
- Show loading state on button (`Loader2` + disabled)
- Clear error messages under fields
- Auto-focus first input

---

### 6.2 Dashboard (Projects List)

**Layout:**
```
┌─────────────────────────────────────────────────────────┐
│ Navbar: Logo | Search | Bell | Avatar                  │
├─────────────────────────────────────────────────────────┤
│ My Projects                          [+ New Project]   │
│                                                         │
│ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐    │
│ │ Project  │ │ Project  │ │ Project  │ │ Project  │    │
│ │ Card     │ │ Card     │ │ Card     │ │ Card     │    │
│ └──────────┘ └──────────┘ └──────────┘ └──────────┘    │
└─────────────────────────────────────────────────────────┘
```

**Project Card Design:**
- `Card` with hover effect (`hover:shadow-md transition`)
- Project name (`font-semibold`)
- Short description (line-clamp-2)
- Footer: members count + last updated
- Click → navigate to Project Board

**Empty State:**
- Illustration or icon (`FolderKanban`)
- Message: "No projects yet"
- Primary button: "Create your first project"

---

### 6.3 Project Board (Kanban) – Most Important Screen

**Layout:**
```
┌────────────────────────────────────────────────────────────────────┐
│ ← Project Name     [Members] [Invite]           🔔  Avatar         │
├─────────────┬─────────────┬─────────────┬──────────────────────────┤
│ Todo (4)    │ In Progress │ Review (2)  │ Done (5)                 │
│             │ (3)         │             │                          │
│ [TaskCard]  │ [TaskCard]  │ [TaskCard]  │ [TaskCard]               │
│ [TaskCard]  │ [TaskCard]  │             │                          │
│ + Add Task  │ + Add Task  │ + Add Task  │                          │
└─────────────┴─────────────┴─────────────┴──────────────────────────┘
```

**Column Design:**
- Background: `bg-slate-100/80`
- Header: status name + count badge
- Scrollable list of TaskCards
- "+ Add Task" button at bottom

**Task Card Design:**
```
┌────────────────────────────┐
│ Design Homepage            │
│                            │
│ [High]  📅 12 Nov          │
│                            │
│ 👤 Sarah     💬 3          │
└────────────────────────────┘
```

- White background, `rounded-lg`, `shadow-sm`
- Title (font-medium)
- Priority `Badge` (colored)
- Due date with `Calendar` icon
- Assignee `Avatar` (small)
- Comment count with `MessageSquare` icon
- Drag handle (`GripVertical`) on hover
- Click → open Task Drawer

**Drag & Drop:**
- Use `@dnd-kit`
- Smooth movement
- Visual placeholder while dragging
- Optimistic UI update + rollback on error

---

### 6.4 Task Detail Drawer (Sheet)

Use shadcn **`Sheet`** (right side).

**Content Structure:**
1. Header: Title (editable) + Close button
2. Meta row: Status Select + Priority Select
3. Assignee Select + Due Date
4. Description (Textarea)
5. Separator
6. Comments section
7. Comment input at bottom

**Components used:**
- `Sheet`, `SheetContent`, `SheetHeader`, `SheetTitle`
- `Select`, `Badge`, `Avatar`, `Textarea`, `Button`
- `ScrollArea` for comments
- `Separator`

**UX Notes:**
- Auto focus on title when opening
- Save on blur or explicit Save button
- Real-time new comments appear instantly
- Show "Sending..." state while posting comment

---

### 6.5 Members Management

**Trigger:** Button in Project header → opens Dialog or Sheet

**Content:**
- List of members with:
  - Avatar
  - Full name + email
  - Role badge
  - Actions (change role / remove) – only for owner/admin
- "Invite Member" form at top (email + role select)

**Components:**
- `Dialog` or `Sheet`
- `Avatar`, `Badge`, `Select`, `Button`, `Input`

---

### 6.6 Profile Page

**Layout:**
- Centered or left-aligned card
- Large Avatar with upload overlay
- Form: Full Name, Bio
- Save button

**Avatar Upload UX:**
- Click avatar → open file picker
- Show loading spinner while uploading
- Optimistic preview
- Toast on success/error

---

## 7. Global UI Patterns

### 7.1 Navigation

**Top Navbar:**
- Logo (left)
- Search (center, optional)
- Right side: Notification bell + User Avatar Dropdown

**Avatar Dropdown:**
- Profile
- Settings (optional)
- Logout

### 7.2 Loading States

- Use `Skeleton` for cards and lists
- Button loading: show `Loader2` + disable button
- Full page: centered spinner

### 7.3 Empty States

Always show:
- Relevant Lucide icon
- Short message
- Clear call-to-action button

### 7.4 Toast Notifications (Sonner)

Use for:
- Task created / updated
- Member added
- Comment posted
- Errors
- Real-time events (optional subtle toasts)

```js
toast.success("Task created successfully");
toast.error("Something went wrong");
```

### 7.5 Real-time UX

- When another user creates/updates a task → card appears/updates smoothly
- Subtle highlight animation on new/updated items (optional Framer Motion)
- Show online presence later (optional)

---

## 8. Component Naming Convention

```
components/
├── ui/                 → shadcn components
├── layout/
│   ├── Navbar.jsx
│   ├── ProtectedRoute.jsx
│   └── PageContainer.jsx
├── project/
│   ├── ProjectCard.jsx
│   ├── ProjectGrid.jsx
│   └── CreateProjectDialog.jsx
├── board/
│   ├── KanbanBoard.jsx
│   ├── BoardColumn.jsx
│   └── TaskCard.jsx
├── task/
│   ├── TaskSheet.jsx
│   └── TaskForm.jsx
├── comment/
│   ├── CommentList.jsx
│   └── CommentInput.jsx
└── common/
    ├── UserAvatar.jsx
    ├── PriorityBadge.jsx
    ├── StatusBadge.jsx
    ├── EmptyState.jsx
    └── Loader.jsx
```

---

## 9. Responsive Behavior

| Screen Size       | Behavior                                      |
|-------------------|-----------------------------------------------|
| Desktop (≥1024px) | Full Kanban with 4 columns side by side       |
| Tablet            | Horizontal scroll for columns                 |
| Mobile            | Stack columns or show one column at a time    |

**Priority:** Make desktop experience excellent first.

---

## 10. Accessibility Rules

- All interactive elements must be keyboard accessible
- Use proper `aria-label` on icon-only buttons
- Maintain focus management inside Dialog / Sheet
- Sufficient color contrast
- Form errors linked with inputs

---

## 11. Animation Guidelines (Optional)

Keep animations subtle:
- Card hover: `transition-shadow`
- Sheet / Dialog: default shadcn animations
- Task appear: simple fade-in
- Drag: smooth transform only

Avoid excessive motion.

---

## 12. Recommended Package Installation

```bash
# Core
npm install lucide-react clsx tailwind-merge class-variance-authority

# shadcn (run the add commands shown earlier)

# Forms & Validation
npm install react-hook-form @hookform/resolvers zod

# Drag and Drop
npm install @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities

# Toast
npm install sonner

# State & Data
npm install zustand @tanstack/react-query axios

# Optional animations
npm install framer-motion
```

---

## 13. UI Implementation Priority

1. Setup Tailwind + shadcn/ui + Lucide
2. Auth pages (Login / Register)
3. Navbar + Layout
4. Dashboard + ProjectCard
5. Kanban Board + TaskCard
6. Task Sheet (Drawer)
7. Comments
8. Members Dialog
9. Profile + Avatar upload
10. Empty states, Skeletons, Toasts
11. Drag & Drop polish
12. Real-time visual feedback

---

## 14. Final Design Principles

1. **Clarity over decoration**
2. **Consistency** – same patterns everywhere
3. **Feedback** – every action should have visible response
4. **Speed** – optimistic updates where possible
5. **Breathing room** – generous whitespace
6. **Real-time feel** – users should feel the app is alive

---

**End of UI/UX Design Document**

Use this file together with `PROJECT_SPEC.md` for full frontend implementation.
