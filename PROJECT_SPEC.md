# Real-time Project Collaboration App
## Complete Project Specification for Coding Agents

> This document is the single source of truth for the entire application.
> Use it to understand architecture, features, database, APIs, real-time behavior, and frontend structure.

---

## 1. Project Overview

**Name:** CollabFlow

**Type:** Real-time Project Collaboration Platform

**Similar to:** Trello + Linear + Notion (lightweight version)

**Goal:** Multiple users can create projects, manage tasks on a Kanban board, comment, invite members, and see live updates without refreshing the page.

**Stack Summary:**

| Layer          | Technology                                      |
|----------------|-------------------------------------------------|
| Frontend       | React + Vite + Tailwind CSS + Shadcn/UI         |
| Backend        | Node.js + Express                               |
| Database       | PostgreSQL (via Supabase)                       |
| ORM            | **Prisma** (Recommended & Primary)              |
| Auth           | Custom JWT (bcryptjs + jsonwebtoken)            |
| File Upload    | Cloudinary (avatars)                            |
| Real-time      | Socket.io                                       |
| Validation     | Zod                                             |
| Language       | Plain JavaScript (TypeScript optional)          |

---

## 2. Core Features

### 2.1 Authentication
- Register (email, password, full_name)
- Login
- JWT based authentication
- Protected routes
- Logout

### 2.2 User Profile
- View own profile
- Update full_name / bio
- Upload / change avatar (Cloudinary)

### 2.3 Projects
- Create project
- List all projects of the logged-in user
- View single project
- Update project (name, description, status)
- Delete project
- Project statuses: `active`, `archived`, `completed`

### 2.4 Project Members
- Add member by email
- List members of a project
- Change member role
- Remove member
- Roles: `owner`, `admin`, `member`, `viewer`

### 2.5 Tasks (Kanban)
- Create task inside a project
- List tasks by project
- Update task (title, description, status, priority, assignee, due_date, position)
- Delete task
- Task statuses: `todo`, `in_progress`, `review`, `done`
- Priorities: `low`, `medium`, `high`, `urgent`
- Drag & drop support (frontend)

### 2.6 Comments
- Add comment on a task
- List comments of a task
- Update own comment
- Delete own comment

### 2.7 Real-time Features (Socket.io)
- Join / leave project room
- Live task created / updated / deleted
- Live comment added
- Live member added / removed

---

## 3. Prisma – Complete Setup & Usage

### 3.1 Installation

```bash
npm install prisma @prisma/client
npm install -D prisma
npx prisma init
```

### 3.2 Environment Variables (`.env`)

```env
# Connection pooling (for application)
DATABASE_URL="postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres?pgbouncer=true"

# Direct connection (for migrations)
DIRECT_URL="postgresql://postgres.[PROJECT-REF]:[PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres"

JWT_SECRET=your_super_long_random_secret
PORT=5000

CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
```

### 3.3 Complete Prisma Schema

**File:** `prisma/schema.prisma`

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}

// ======================
// ENUMS
// ======================

enum ProjectStatus {
  active
  archived
  completed
}

enum TaskStatus {
  todo
  in_progress
  review
  done
}

enum MemberRole {
  owner
  admin
  member
  viewer
}

enum TaskPriority {
  low
  medium
  high
  urgent
}

// ======================
// MODELS
// ======================

model User {
  id           String   @id @default(uuid())
  email        String   @unique
  passwordHash String   @map("password_hash")
  createdAt    DateTime @default(now()) @map("created_at")
  lastActive   DateTime? @map("last_active")

  profile         UserProfile?
  ownedProjects   Project[]       @relation("ProjectOwner")
  memberships     ProjectMember[]
  createdTasks    Task[]          @relation("TaskCreator")
  assignedTasks   Task[]          @relation("TaskAssignee")
  comments        Comment[]

  @@map("users")
}

model UserProfile {
  userId    String   @id @map("user_id")
  fullName  String   @map("full_name")
  avatarUrl String?  @map("avatar_url")
  bio       String?
  updatedAt DateTime @updatedAt @map("updated_at")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("user_profiles")
}

model Project {
  id          String        @id @default(uuid())
  name        String
  description String?
  status      ProjectStatus @default(active)
  ownerId     String        @map("owner_id")
  createdAt   DateTime      @default(now()) @map("created_at")
  updatedAt   DateTime      @updatedAt @map("updated_at")

  owner   User            @relation("ProjectOwner", fields: [ownerId], references: [id])
  members ProjectMember[]
  tasks   Task[]

  @@map("projects")
}

model ProjectMember {
  id        String     @id @default(uuid())
  projectId String     @map("project_id")
  userId    String     @map("user_id")
  role      MemberRole @default(member)
  joinedAt  DateTime   @default(now()) @map("joined_at")

  project Project @relation(fields: [projectId], references: [id], onDelete: Cascade)
  user    User    @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([projectId, userId])
  @@map("project_members")
}

model Task {
  id          String       @id @default(uuid())
  projectId   String       @map("project_id")
  title       String
  description String?
  status      TaskStatus   @default(todo)
  priority    TaskPriority @default(medium)
  assigneeId  String?      @map("assignee_id")
  createdById String       @map("created_by")
  dueDate     DateTime?    @map("due_date") @db.Date
  position    Int          @default(0)
  createdAt   DateTime     @default(now()) @map("created_at")
  updatedAt   DateTime     @updatedAt @map("updated_at")

  project  Project   @relation(fields: [projectId], references: [id], onDelete: Cascade)
  assignee User?     @relation("TaskAssignee", fields: [assigneeId], references: [id])
  creator  User      @relation("TaskCreator", fields: [createdById], references: [id])
  comments Comment[]

  @@map("tasks")
}

model Comment {
  id        String   @id @default(uuid())
  taskId    String   @map("task_id")
  userId    String   @map("user_id")
  content   String
  createdAt DateTime @default(now()) @map("created_at")

  task Task @relation(fields: [taskId], references: [id], onDelete: Cascade)
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("comments")
}
```

### 3.4 Prisma Client Setup

**File:** `src/config/prisma.js`

```js
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis;

const prisma = globalForPrisma.prisma || new PrismaClient({
  log: process.env.NODE_ENV === 'development' 
    ? ['query', 'error', 'warn'] 
    : ['error'],
});

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export default prisma;
```

### 3.5 Prisma Commands

```bash
# Generate Prisma Client
npx prisma generate

# Create and apply migration
npx prisma migrate dev --name init

# Push schema without migration (good for prototyping)
npx prisma db push

# Pull schema from existing database
npx prisma db pull

# Open visual database browser
npx prisma studio

# Reset database (careful!)
npx prisma migrate reset
```

---

## 4. Complete Prisma Service Examples

### 4.1 Auth Service (`src/services/authService.js`)

```js
import prisma from '../config/prisma.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = '7d';

export const registerUser = async ({ email, password, full_name }) => {
  const existing = await prisma.user.findUnique({
    where: { email }
  });

  if (existing) {
    throw new Error('Email already registered');
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      profile: {
        create: {
          fullName: full_name
        }
      }
    },
    include: {
      profile: true
    }
  });

  const token = jwt.sign(
    { id: user.id, email: user.email },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );

  return {
    user: {
      id: user.id,
      email: user.email,
      full_name: user.profile.fullName,
      avatar_url: user.profile.avatarUrl
    },
    token
  };
};

export const loginUser = async ({ email, password }) => {
  const user = await prisma.user.findUnique({
    where: { email },
    include: { profile: true }
  });

  if (!user) {
    throw new Error('Invalid email or password');
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new Error('Invalid email or password');
  }

  // Update last active
  await prisma.user.update({
    where: { id: user.id },
    data: { lastActive: new Date() }
  });

  const token = jwt.sign(
    { id: user.id, email: user.email },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );

  return {
    user: {
      id: user.id,
      email: user.email,
      full_name: user.profile?.fullName,
      avatar_url: user.profile?.avatarUrl
    },
    token
  };
};
```

### 4.2 User Service (`src/services/userService.js`)

```js
import prisma from '../config/prisma.js';

export const getMyProfile = async (userId) => {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      createdAt: true,
      profile: {
        select: {
          fullName: true,
          avatarUrl: true,
          bio: true
        }
      }
    }
  });
};

export const updateAvatar = async (userId, avatarUrl) => {
  return prisma.userProfile.update({
    where: { userId },
    data: { avatarUrl },
    select: {
      userId: true,
      fullName: true,
      avatarUrl: true,
      bio: true
    }
  });
};

export const updateProfile = async (userId, data) => {
  return prisma.userProfile.update({
    where: { userId },
    data: {
      fullName: data.full_name,
      bio: data.bio
    }
  });
};
```

### 4.3 Project Service (`src/services/projectService.js`)

```js
import prisma from '../config/prisma.js';

export const createProject = async ({ name, description, ownerId }) => {
  return prisma.project.create({
    data: {
      name,
      description,
      ownerId,
      members: {
        create: {
          userId: ownerId,
          role: 'owner'
        }
      }
    },
    include: {
      members: {
        include: {
          user: {
            select: {
              id: true,
              email: true,
              profile: { select: { fullName: true, avatarUrl: true } }
            }
          }
        }
      }
    }
  });
};

export const getAllProjects = async (userId) => {
  return prisma.project.findMany({
    where: {
      members: {
        some: { userId }
      }
    },
    include: {
      _count: {
        select: { members: true, tasks: true }
      }
    },
    orderBy: { updatedAt: 'desc' }
  });
};

export const getProjectById = async (id) => {
  return prisma.project.findUnique({
    where: { id },
    include: {
      members: {
        include: {
          user: {
            select: {
              id: true,
              email: true,
              profile: { select: { fullName: true, avatarUrl: true } }
            }
          }
        }
      }
    }
  });
};

export const updateProject = async (id, data) => {
  return prisma.project.update({
    where: { id },
    data: {
      name: data.name,
      description: data.description,
      status: data.status
    }
  });
};

export const deleteProject = async (id) => {
  return prisma.project.delete({
    where: { id }
  });
};
```

### 4.4 Member Service (`src/services/memberService.js`)

```js
import prisma from '../config/prisma.js';

export const addMember = async (projectId, email, role = 'member') => {
  const user = await prisma.user.findUnique({
    where: { email }
  });

  if (!user) {
    throw new Error('User not found with this email');
  }

  const existing = await prisma.projectMember.findUnique({
    where: {
      projectId_userId: {
        projectId,
        userId: user.id
      }
    }
  });

  if (existing) {
    throw new Error('User is already a member of this project');
  }

  return prisma.projectMember.create({
    data: {
      projectId,
      userId: user.id,
      role
    },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          profile: { select: { fullName: true, avatarUrl: true } }
        }
      }
    }
  });
};

export const getProjectMembers = async (projectId) => {
  return prisma.projectMember.findMany({
    where: { projectId },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          profile: { select: { fullName: true, avatarUrl: true } }
        }
      }
    },
    orderBy: { joinedAt: 'asc' }
  });
};

export const updateMemberRole = async (projectId, memberId, role) => {
  return prisma.projectMember.update({
    where: { id: memberId },
    data: { role }
  });
};

export const removeMember = async (memberId) => {
  return prisma.projectMember.delete({
    where: { id: memberId }
  });
};

export const isProjectMember = async (projectId, userId) => {
  return prisma.projectMember.findUnique({
    where: {
      projectId_userId: { projectId, userId }
    }
  });
};
```

### 4.5 Task Service (`src/services/taskService.js`)

```js
import prisma from '../config/prisma.js';

export const createTask = async (data) => {
  return prisma.task.create({
    data: {
      projectId: data.project_id,
      title: data.title,
      description: data.description,
      status: data.status || 'todo',
      priority: data.priority || 'medium',
      assigneeId: data.assignee_id || null,
      createdById: data.created_by,
      dueDate: data.due_date || null,
      position: data.position || 0
    },
    include: {
      assignee: {
        select: {
          id: true,
          profile: { select: { fullName: true, avatarUrl: true } }
        }
      }
    }
  });
};

export const getTasksByProject = async (projectId) => {
  return prisma.task.findMany({
    where: { projectId },
    include: {
      assignee: {
        select: {
          id: true,
          profile: { select: { fullName: true, avatarUrl: true } }
        }
      },
      _count: {
        select: { comments: true }
      }
    },
    orderBy: [
      { position: 'asc' },
      { createdAt: 'desc' }
    ]
  });
};

export const getTaskById = async (id) => {
  return prisma.task.findUnique({
    where: { id },
    include: {
      assignee: {
        select: {
          id: true,
          profile: { select: { fullName: true, avatarUrl: true } }
        }
      },
      creator: {
        select: {
          id: true,
          profile: { select: { fullName: true, avatarUrl: true } }
        }
      },
      comments: {
        include: {
          user: {
            select: {
              id: true,
              profile: { select: { fullName: true, avatarUrl: true } }
            }
          }
        },
        orderBy: { createdAt: 'asc' }
      }
    }
  });
};

export const updateTask = async (id, data) => {
  const updateData = {};

  if (data.title !== undefined) updateData.title = data.title;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.status !== undefined) updateData.status = data.status;
  if (data.priority !== undefined) updateData.priority = data.priority;
  if (data.assignee_id !== undefined) updateData.assigneeId = data.assignee_id;
  if (data.due_date !== undefined) updateData.dueDate = data.due_date;
  if (data.position !== undefined) updateData.position = data.position;

  return prisma.task.update({
    where: { id },
    data: updateData,
    include: {
      assignee: {
        select: {
          id: true,
          profile: { select: { fullName: true, avatarUrl: true } }
        }
      }
    }
  });
};

export const deleteTask = async (id) => {
  return prisma.task.delete({
    where: { id }
  });
};
```

### 4.6 Comment Service (`src/services/commentService.js`)

```js
import prisma from '../config/prisma.js';

export const createComment = async (taskId, userId, content) => {
  return prisma.comment.create({
    data: {
      taskId,
      userId,
      content
    },
    include: {
      user: {
        select: {
          id: true,
          profile: { select: { fullName: true, avatarUrl: true } }
        }
      }
    }
  });
};

export const getCommentsByTask = async (taskId) => {
  return prisma.comment.findMany({
    where: { taskId },
    include: {
      user: {
        select: {
          id: true,
          profile: { select: { fullName: true, avatarUrl: true } }
        }
      }
    },
    orderBy: { createdAt: 'asc' }
  });
};

export const updateComment = async (id, userId, content) => {
  // Only allow owner of the comment to update
  const comment = await prisma.comment.findFirst({
    where: { id, userId }
  });

  if (!comment) return null;

  return prisma.comment.update({
    where: { id },
    data: { content },
    include: {
      user: {
        select: {
          id: true,
          profile: { select: { fullName: true, avatarUrl: true } }
        }
      }
    }
  });
};

export const deleteComment = async (id, userId) => {
  const comment = await prisma.comment.findFirst({
    where: { id, userId }
  });

  if (!comment) return null;

  return prisma.comment.delete({
    where: { id }
  });
};
```

---

## 5. Backend Folder Structure

```
backend/
├── prisma/
│   └── schema.prisma
├── src/
│   ├── config/
│   │   ├── prisma.js
│   │   └── cloudinary.js
│   ├── controllers/
│   ├── services/               # All Prisma logic lives here
│   ├── routes/
│   ├── middleware/
│   ├── validators/
│   ├── app.js
│   └── server.js
├── .env
└── package.json
```

---

## 6. API Endpoints Summary

| Method | Endpoint                                      | Description                |
|--------|-----------------------------------------------|----------------------------|
| POST   | /api/auth/register                            | Register                   |
| POST   | /api/auth/login                               | Login                      |
| GET    | /api/users/me                                 | Get my profile             |
| POST   | /api/users/avatar                             | Upload avatar              |
| POST   | /api/projects                                 | Create project             |
| GET    | /api/projects                                 | List my projects           |
| GET    | /api/projects/:id                             | Get project                |
| PUT    | /api/projects/:id                             | Update project             |
| DELETE | /api/projects/:id                             | Delete project             |
| POST   | /api/projects/:projectId/members              | Add member                 |
| GET    | /api/projects/:projectId/members              | List members               |
| PATCH  | /api/projects/:projectId/members/:memberId    | Change role                |
| DELETE | /api/projects/:projectId/members/:memberId    | Remove member              |
| POST   | /api/tasks                                    | Create task                |
| GET    | /api/tasks/project/:projectId                 | Get tasks by project       |
| GET    | /api/tasks/:id                                | Get single task            |
| PUT    | /api/tasks/:id                                | Update task                |
| DELETE | /api/tasks/:id                                | Delete task                |
| POST   | /api/tasks/:taskId/comments                   | Add comment                |
| GET    | /api/tasks/:taskId/comments                   | List comments              |
| PUT    | /api/tasks/:taskId/comments/:id               | Update comment             |
| DELETE | /api/tasks/:taskId/comments/:id               | Delete comment             |

---

## 7. Real-time (Socket.io)

- `join_project` / `leave_project`
- Emit after successful Prisma operations:
  - `task_created`
  - `task_updated`
  - `task_deleted`
  - `comment_added`
  - `member_added`
  - `member_removed`

```js
const io = req.app.get('io');
io.to(`project_${projectId}`).emit('task_created', task);
```

---

## 8. Frontend Overview

- **React + Vite + Tailwind + Shadcn/UI**
- Pages: Login, Register, Dashboard, ProjectBoard (Kanban), Profile
- Real-time with `socket.io-client`
- Axios + TanStack Query recommended
- Drag & Drop with `@dnd-kit`

---

## 9. Coding Rules for Agents

1. **Always use Prisma** – do not write raw SQL
2. Keep business logic inside `services/`
3. Controllers should only handle req/res
4. Validate all inputs with Zod
5. Protect every route except auth routes
6. Never return `passwordHash`
7. Use `include` and `select` properly
8. Emit socket events only after successful Prisma write
9. Use consistent response format:
   ```json
   { "success": true, "data": ... }
   { "success": false, "message": "..." }
   ```

---

## 10. Development Order

1. Prisma schema + migrate
2. Auth (register/login)
3. User profile + avatar
4. Projects
5. Members
6. Tasks
7. Comments
8. Socket.io
9. Frontend pages
10. Kanban + real-time

---

**End of Specification**

This document now contains the complete Prisma implementation for the entire project.
