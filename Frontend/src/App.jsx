import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import { LoaderCircle, LogOut } from "lucide-react";
import { Toaster, toast } from "sonner";
import { api, clearSession, getToken, setSession, socketUrl, toApiStatus, toUiProject, toUiTask } from "./lib/api.js";
import { readStorage } from "./lib/storage.js";
import Sidebar from "./components/layout/Sidebar.jsx";
import Topbar from "./components/layout/Topbar.jsx";

const Dashboard = lazy(() => import("./pages/Dashboard.jsx"));
const Board = lazy(() => import("./components/board/KanbanBoard.jsx"));
const MyTasks = lazy(() => import("./pages/MyTasks.jsx"));
const ActivityPage = lazy(() => import("./pages/Activity.jsx"));
const SearchPage = lazy(() => import("./pages/Search.jsx"));
const ProfilePage = lazy(() => import("./pages/Profile.jsx"));
const AuthPage = lazy(() => import("./pages/auth/AuthPage.jsx"));
const TaskDrawer = lazy(() => import("./components/task/TaskDrawer.jsx"));
const ActionModals = lazy(() => import("./components/project/ActionModals.jsx"));

function PageLoading() {
  return <div className="page-loading" role="status" aria-live="polite">
    <LoaderCircle size={20} className="loading-spinner" />
    <span>Loading your workspace...</span>
  </div>;
}

const toUiMember = (member) => {
  const person = member.user || {};
  const personProfile = person.profile || {};
  const name = member.full_name || personProfile.fullName || personProfile.full_name || person.full_name || member.email || "Team member";
  return {
    id: member.user_id || person.id || member.id,
    memberId: member.id,
    name,
    email: member.email || person.email || "",
    initials: name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase(),
    avatarUrl: member.avatar_url || personProfile.avatarUrl || personProfile.avatar_url || "",
    color: "lilac",
    role: member.role,
  };
};

const toWorkspaceTask = (record, userId, members = [], previous) => {
  const task = toUiTask({
    ...record,
    comment_count: record.comment_count ?? previous?.comments ?? 0,
  }, userId);
  const assignedMember = members.find((member) => String(member.id) === String(record.assignee_id));
  const previousAssignee = previous?.assignees?.find((member) => String(member.id) === String(record.assignee_id));
  if (assignedMember || previousAssignee) task.assignees = [assignedMember || previousAssignee];
  return task;
};

function App() {
  const [page, setPage] = useState("Overview");
  const [activeProject, setActiveProject] = useState("");
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [activity] = useState([]);
  const [selectedTask, setSelectedTask] = useState(null);
  const [modal, setModal] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All tasks");
  const [workspaceLoading, setWorkspaceLoading] = useState(true);
  const [taskStatus, setTaskStatus] = useState("To do");
  const [menu, setMenu] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [comments, setComments] = useState({});
  const commentCountEvents = useRef(new Set());
  const searchInputRef = useRef(null);
  const [commentText, setCommentText] = useState("");
  const [unreadCount, setUnreadCount] = useState(0);
  const [token, setToken] = useState(() => getToken());
  const [authenticated, setAuthenticated] = useState(() => Boolean(getToken()));
  const [user, setUser] = useState(() => readStorage("orbit-user", null));
  const [profile, setProfile] = useState(() => readStorage("orbit-profile", { name: "Team member", email: "", role: "Member" }));
  const [profileImage, setProfileImage] = useState(() => readStorage("orbit-avatar", ""));
  const [theme, setTheme] = useState(() => {
    const savedTheme = readStorage("orbit-theme", null);
    if (savedTheme === "light" || savedTheme === "dark") return savedTheme;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("orbit-theme", JSON.stringify(theme));
  }, [theme]);

  useEffect(() => {
    const handleShortcut = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPage("Search");
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  const notify = (message) => toast(message);

  const projectsWithStats = useMemo(() => projects.map((item) => {
    const projectTasks = tasks.filter((task) => task.projectId === item.id);
    const completed = projectTasks.filter((task) => task.status === "Done").length;
    return {
      ...item,
      tasks: projectTasks.length,
      progress: projectTasks.length ? Math.round((completed / projectTasks.length) * 100) : 0,
    };
  }), [projects, tasks]);

  const project = projectsWithStats.find((item) => item.id === activeProject) || projectsWithStats[0] || {
    id: "",
    name: "Your projects",
    description: "Create a project to get started.",
    color: "violet",
    icon: "✳",
    members: [],
  };

  useEffect(() => {
    if (!authenticated || !token) return undefined;
    let active = true;
    setWorkspaceLoading(true);

    const loadWorkspace = async () => {
      try {
        const [profileRecord, projectRows] = await Promise.all([
          api.profile.get(),
          api.projects.list(),
        ]);
        if (!active) return;
        const memberGroups = await Promise.all(projectRows.map((item) => api.projects.members(item.id)));
        if (!active) return;
        const nextProjects = projectRows.map((item, index) => ({
          ...toUiProject(item, index),
          members: memberGroups[index].map(toUiMember),
        }));
        setProjects(nextProjects);
        setActiveProject((current) => nextProjects.some((item) => item.id === current) ? current : (nextProjects[0]?.id || ""));

        const taskGroups = await Promise.all(projectRows.map((item) => api.tasks.list(item.id)));
        if (!active) return;
        setTasks(taskGroups.flatMap((group, index) => group.map((item) =>
          toWorkspaceTask(item, profileRecord.id, nextProjects[index]?.members),
        )));
        const nextUser = { ...user, ...profileRecord };
        setUser(nextUser);
        setProfile({
          name: profileRecord.full_name || "Team member",
          email: profileRecord.email || "",
          role: "Member",
          bio: profileRecord.bio || "",
        });
        setProfileImage(profileRecord.avatar_url || "");
      } catch (error) {
        if (!active) return;
        if (error.status === 401) {
          clearSession();
          setToken(null);
          setAuthenticated(false);
          setUser(null);
        } else {
          toast.error(`Unable to load your workspace: ${error.message}`);
        }
      } finally {
        if (active) setWorkspaceLoading(false);
      }
    };

    loadWorkspace();
    return () => {
      active = false;
    };
  }, [authenticated, token, user?.id]);

  useEffect(() => {
    if (!authenticated || !token || !activeProject) return undefined;
    const socket = io(socketUrl, { auth: { token } });
    const projectMembers = projects.find((item) => item.id === activeProject)?.members || [];
    const upsertTask = (record) => {
      setTasks((current) => {
        const previous = current.find((item) => item.id === record.id);
        const updated = toWorkspaceTask(record, user?.id, projectMembers, previous);
        return [...current.filter((item) => item.id !== updated.id), updated];
      });
      setSelectedTask((current) => current?.id === record.id
        ? toWorkspaceTask(record, user?.id, projectMembers, current)
        : current);
    };

    socket.on("connect", () => socket.emit("join_project", activeProject));
    socket.on("task_created", upsertTask);
    socket.on("task_updated", upsertTask);
    socket.on("task_deleted", (record) => {
      setTasks((current) => current.filter((item) => item.id !== record.id));
      setSelectedTask((current) => current?.id === record.id ? null : current);
    });
    socket.on("comment_added", (comment) => {
      const eventKey = `add:${comment.id}`;
      if (!commentCountEvents.current.has(eventKey)) {
        commentCountEvents.current.add(eventKey);
        setTasks((current) => current.map((task) => task.id === comment.task_id
          ? { ...task, comments: task.comments + 1 }
          : task));
        setSelectedTask((current) => current?.id === comment.task_id
          ? { ...current, comments: current.comments + 1 }
          : current);
      }
      setComments((current) => {
        const taskComments = current[comment.task_id] || [];
        return taskComments.some((item) => item.id === comment.id)
          ? current
          : { ...current, [comment.task_id]: [...taskComments, comment] };
      });
    });
    socket.on("comment_updated", (comment) => {
      setComments((current) => ({
        ...current,
        [comment.task_id]: (current[comment.task_id] || []).map((item) => item.id === comment.id ? comment : item),
      }));
    });
    socket.on("comment_deleted", (comment) => {
      const eventKey = `delete:${comment.id}`;
      if (!commentCountEvents.current.has(eventKey)) {
        commentCountEvents.current.add(eventKey);
        setTasks((current) => current.map((task) => task.id === comment.task_id
          ? { ...task, comments: Math.max(0, task.comments - 1) }
          : task));
        setSelectedTask((current) => current?.id === comment.task_id
          ? { ...current, comments: Math.max(0, current.comments - 1) }
          : current);
      }
      setComments((current) => ({
        ...current,
        [comment.task_id]: (current[comment.task_id] || []).filter((item) => item.id !== comment.id),
      }));
    });
    socket.on("member_added", (member) => {
      const nextMember = toUiMember(member);
      setProjects((current) => current.map((item) => item.id === activeProject
        ? { ...item, members: [...item.members.filter((entry) => entry.id !== nextMember.id), nextMember] }
        : item));
    });
    socket.on("member_updated", (member) => {
      const nextMember = toUiMember(member);
      setProjects((current) => current.map((item) => item.id === activeProject
        ? { ...item, members: item.members.map((entry) => entry.memberId === nextMember.memberId ? nextMember : entry) }
        : item));
    });
    socket.on("member_removed", (member) => {
      const removedId = member.user_id || member.user?.id;
      setProjects((current) => current.map((item) => item.id === activeProject
        ? { ...item, members: item.members.filter((entry) => entry.id !== removedId && entry.memberId !== member.id) }
        : item));
    });
    socket.on("notification_created", () => setUnreadCount((count) => count + 1));
    socket.on("notifications_read_all", () => setUnreadCount(0));

    return () => {
      socket.emit("leave_project", activeProject);
      socket.disconnect();
    };
  }, [authenticated, token, activeProject, user?.id, projects]);

  const handleAuthenticated = (session) => {
    setSession(session);
    setToken(session.token);
    setUser(session.user);
    setProfile({
      name: session.user.full_name || session.user.name || "Team member",
      email: session.user.email || "",
      role: "Member",
    });
    setAuthenticated(true);
  };

  const signOut = () => {
    clearSession();
    localStorage.removeItem("orbit-auth");
    setToken(null);
    setUser(null);
    setProjects([]);
    setTasks([]);
    setComments({});
    commentCountEvents.current.clear();
    setUnreadCount(0);
    setSelectedTask(null);
    setAuthenticated(false);
  };

  const openBoard = (id = activeProject) => {
    if (!id) {
      notify("Create a project before opening a board.");
      return;
    }
    setActiveProject(id);
    setPage("Board");
    setMobileOpen(false);
  };

  const filteredTasks = useMemo(() => tasks.filter((task) => {
    const matchesSearch = `${task.title} ${task.tag} ${task.status}`.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === "All tasks" || task.priority === filter;
    return matchesSearch && matchesFilter;
  }), [tasks, search, filter]);
  const projectTasks = filteredTasks.filter((task) => task.projectId === activeProject);
  const myTasksCount = tasks.filter((task) => task.assignedToCurrentUser && task.status !== "Done").length;
  const teamMemberCount = new Set(projects.flatMap((item) => item.members.map((member) => member.id))).size;
  const firstName = profile.name?.trim().split(/\s+/)[0] || "there";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const today = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).toUpperCase();
  const canManageProject = project.members.some((member) =>
    String(member.id) === String(user?.id) && ["owner", "admin"].includes(member.role),
  ) || String(project.owner_id) === String(user?.id);
  const canDeleteProject = String(project.owner_id) === String(user?.id);
  const showNotifications = async () => {
    try {
      const { count } = await api.notifications.unreadCount();
      setUnreadCount(count);
      notify(count ? `You have ${count} unread notification${count === 1 ? "" : "s"}.` : "You're all caught up.");
    } catch (error) {
      notify(`Unable to load notifications: ${error.message}`);
    }
  };

  if (!authenticated) {
    return <Suspense fallback={<PageLoading />}><AuthPage onAuthenticated={handleAuthenticated} /></Suspense>;
  }

  const moveTask = async (id, status) => {
    try {
      await updateTask(id, { status });
    } catch {
      // updateTask already reports the request failure.
    }
  };

  const updateTask = async (id, changes) => {
    const apiChanges = { ...changes };
    if (apiChanges.status) apiChanges.status = toApiStatus(apiChanges.status);
    if (apiChanges.priority) apiChanges.priority = apiChanges.priority.toLowerCase();
    try {
      const record = await api.tasks.update(id, apiChanges);
      const previous = tasks.find((task) => task.id === id);
      const updated = toWorkspaceTask(record, user?.id, project.members, previous);
      setTasks((current) => {
        return current.map((task) => task.id === id
          ? toWorkspaceTask(record, user?.id, project.members, task)
          : task);
      });
      setSelectedTask((current) => current?.id === id
        ? toWorkspaceTask(record, user?.id, project.members, current)
        : current);
      return updated;
    } catch (error) {
      notify(`Unable to update task: ${error.message}`);
      throw error;
    }
  };

  const deleteTask = async (task) => {
    if (!window.confirm(`Delete "${task.title}"? This cannot be undone.`)) return;
    try {
      await api.tasks.delete(task.id);
      setTasks((current) => current.filter((item) => item.id !== task.id));
      setSelectedTask(null);
      notify("Task deleted");
    } catch (error) {
      notify(`Unable to delete task: ${error.message}`);
    }
  };

  const addTask = async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = form.get("title")?.toString().trim();
    if (!title || !activeProject) {
      notify(activeProject ? "Enter a task name." : "Create a project before adding tasks.");
      return;
    }

    try {
      const record = await api.tasks.create({
        project_id: activeProject,
        title,
        description: form.get("description")?.toString() || "",
        status: toApiStatus(form.get("status")?.toString() || "To do"),
        priority: (form.get("priority")?.toString() || "Medium").toLowerCase(),
        due_date: form.get("due")?.toString() || null,
        assignee_id: form.get("assignee_id")?.toString() || null,
      });
      const task = toWorkspaceTask(record, user?.id, project.members);
      setTasks((current) => [task, ...current]);
      setModal(null);
      notify("Task added to your board");
    } catch (error) {
      notify(`Unable to create task: ${error.message}`);
    }
  };

  const addProject = async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = form.get("name")?.toString().trim();
    if (!name) {
      notify("Enter a project name.");
      return;
    }

    try {
      const record = await api.projects.create({
        name,
        description: form.get("description")?.toString() || "",
      });
      const created = {
        ...toUiProject(record),
        members: [{
          id: user?.id,
          name: profile.name,
          initials: profile.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase(),
          color: "lilac",
        }],
      };
      setProjects((current) => [created, ...current]);
      setActiveProject(created.id);
      setModal(null);
      notify("Project created");
    } catch (error) {
      notify(`Unable to create project: ${error.message}`);
    }
  };

  const updateProject = async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const record = await api.projects.update(activeProject, {
        name: form.get("name")?.toString().trim(),
        description: form.get("description")?.toString() || "",
        status: form.get("status")?.toString(),
      });
      setProjects((current) => current.map((item, index) => item.id === activeProject
        ? { ...item, ...toUiProject(record, index), members: item.members }
        : item));
      setModal(null);
      notify("Project updated");
    } catch (error) {
      notify(`Unable to update project: ${error.message}`);
    }
  };

  const deleteProject = async () => {
    if (!window.confirm(`Delete "${project.name}" and all of its tasks? This cannot be undone.`)) return;
    try {
      await api.projects.delete(activeProject);
      const remainingProjects = projects.filter((item) => item.id !== activeProject);
      setProjects(remainingProjects);
      setTasks((current) => current.filter((task) => task.projectId !== activeProject));
      setActiveProject(remainingProjects[0]?.id || "");
      setPage("Overview");
      setModal(null);
      notify("Project deleted");
    } catch (error) {
      notify(`Unable to delete project: ${error.message}`);
    }
  };

  const inviteMember = async (event) => {
    event.preventDefault();
    if (!activeProject) {
      notify("Create a project before adding members.");
      return;
    }
    const form = new FormData(event.currentTarget);
    try {
      await api.projects.addMember(activeProject, {
        email: form.get("email")?.toString().trim(),
        role: form.get("role")?.toString(),
      });
      const members = await api.projects.members(activeProject);
      setProjects((current) => current.map((item) => item.id === activeProject ? {
        ...item,
        members: members.map(toUiMember),
      } : item));
      setModal(null);
      notify("Project member added");
    } catch (error) {
      notify(`Unable to add member: ${error.message}`);
    }
  };

  const updateMemberRole = async (member, role) => {
    try {
      await api.projects.updateMemberRole(activeProject, member.memberId, role);
      setProjects((current) => current.map((item) => item.id === activeProject
        ? { ...item, members: item.members.map((entry) => entry.memberId === member.memberId ? { ...entry, role } : entry) }
        : item));
      notify("Member role updated");
    } catch (error) {
      notify(`Unable to update member role: ${error.message}`);
    }
  };

  const removeMember = async (member) => {
    if (!window.confirm(`Remove ${member.name} from this project?`)) return;
    try {
      await api.projects.removeMember(activeProject, member.memberId);
      setProjects((current) => current.map((item) => item.id === activeProject
        ? { ...item, members: item.members.filter((entry) => entry.memberId !== member.memberId) }
        : item));
      notify("Project member removed");
    } catch (error) {
      notify(`Unable to remove member: ${error.message}`);
    }
  };

  const saveProfile = async (nextProfile) => {
    const record = await api.profile.update(nextProfile.name.trim(), nextProfile.bio || "");
    const nextUser = { ...user, full_name: record.full_name };
    setUser(nextUser);
    setSession({ token, user: nextUser });
    const updatedProfile = { ...profile, ...nextProfile, name: record.full_name };
    setProfile(updatedProfile);
    localStorage.setItem("orbit-profile", JSON.stringify(updatedProfile));
    notify("Profile saved");
  };

  const uploadAvatar = async (file) => {
    const record = await api.profile.uploadAvatar(file);
    setProfileImage(record.avatar_url || "");
    notify("Profile photo updated");
  };

  const openTask = async (task) => {
    setSelectedTask(task);
    setCommentText("");
    try {
      const items = await api.comments.list(task.id);
      setComments((current) => ({ ...current, [task.id]: items }));
    } catch (error) {
      notify(`Unable to load comments: ${error.message}`);
    }
  };

  const addComment = async (event) => {
    event.preventDefault();
    if (!commentText.trim() || !selectedTask) return;

    try {
      const comment = await api.comments.create(selectedTask.id, commentText.trim());
      setComments((current) => {
        const items = current[selectedTask.id] || [];
        return items.some((item) => item.id === comment.id)
          ? current
          : { ...current, [selectedTask.id]: [...items, comment] };
      });
      const eventKey = `add:${comment.id}`;
      if (!commentCountEvents.current.has(eventKey)) {
        commentCountEvents.current.add(eventKey);
        setTasks((current) => current.map((task) => task.id === selectedTask.id
          ? { ...task, comments: task.comments + 1 }
          : task));
        setSelectedTask((current) => current?.id === selectedTask.id
          ? { ...current, comments: current.comments + 1 }
          : current);
      }
      setCommentText("");
    } catch (error) {
      notify(`Unable to send comment: ${error.message}`);
    }
  };

  const updateComment = async (comment, content) => {
    try {
      const updated = await api.comments.update(comment.task_id, comment.id, content);
      setComments((current) => ({
        ...current,
        [comment.task_id]: (current[comment.task_id] || []).map((item) => item.id === updated.id ? updated : item),
      }));
    } catch (error) {
      notify(`Unable to update comment: ${error.message}`);
      throw error;
    }
  };

  const deleteComment = async (comment) => {
    if (!window.confirm("Delete this comment?")) return;
    try {
      await api.comments.delete(comment.task_id, comment.id);
      setComments((current) => ({
        ...current,
        [comment.task_id]: (current[comment.task_id] || []).filter((item) => item.id !== comment.id),
      }));
      const eventKey = `delete:${comment.id}`;
      if (!commentCountEvents.current.has(eventKey)) {
        commentCountEvents.current.add(eventKey);
        setTasks((current) => current.map((task) => task.id === comment.task_id
          ? { ...task, comments: Math.max(0, task.comments - 1) }
          : task));
        setSelectedTask((current) => current?.id === comment.task_id
          ? { ...current, comments: Math.max(0, current.comments - 1) }
          : current);
      }
    } catch (error) {
      notify(`Unable to delete comment: ${error.message}`);
    }
  };

  return (
    <div className="app-shell">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} menu={menu} setMenu={setMenu} notify={notify} setModal={setModal} page={page} setPage={setPage} projects={projectsWithStats} activeProject={activeProject} openBoard={openBoard} profile={profile} profileImage={profileImage} myTasksCount={myTasksCount} onSignOut={signOut} />

      <main className="main-area">
        <Topbar page={page} project={project} search={search} setSearch={setSearch} setPage={setPage} unreadCount={unreadCount} onNotificationsClick={showNotifications} menu={menu} setMenu={setMenu} setMobileOpen={setMobileOpen} profile={profile} profileImage={profileImage} theme={theme} onToggleTheme={() => setTheme((current) => current === "light" ? "dark" : "light")} searchInputRef={searchInputRef} />

        <Suspense fallback={<PageLoading />}>
          <div className="page-transition" key={page}>
            {page === "Overview" && <Dashboard projects={projectsWithStats} tasks={tasks} activity={activity} onOpenBoard={openBoard} onCreate={() => setModal("project")} onSelectTask={openTask} firstName={firstName} greeting={greeting} today={today} teamMemberCount={teamMemberCount} loading={workspaceLoading} />}
            {page === "Board" && <Board project={project} tasks={projectTasks} search={search} setSearch={setSearch} filter={filter} setFilter={setFilter} onAdd={(status = "To do") => { setTaskStatus(status); setModal("task"); }} onSelectTask={openTask} onMoveTask={moveTask} onShare={() => setModal("invite")} onEditProject={() => setModal("edit-project")} canManageProject={canManageProject} loading={workspaceLoading} />}
            {page === "My tasks" && <MyTasks tasks={filteredTasks.filter((task) => task.assignedToCurrentUser)} onSelectTask={openTask} onOpenBoard={openBoard} />}
            {page === "Activity" && <ActivityPage activity={activity} tasks={tasks} onSelectTask={openTask} />}
            {page === "Search" && <SearchPage tasks={filteredTasks} projects={projectsWithStats} query={search} onSelectTask={openTask} onOpenBoard={openBoard} />}
            {page === "Profile" && <ProfilePage profile={profile} onSaveProfile={saveProfile} profileImage={profileImage} onUploadAvatar={uploadAvatar} />}
          </div>
        </Suspense>
      </main>

      {selectedTask && <Suspense fallback={null}><TaskDrawer selectedTask={selectedTask} close={() => setSelectedTask(null)} comments={comments} commentText={commentText} setCommentText={setCommentText} addComment={addComment} onUpdateTask={updateTask} onDeleteTask={deleteTask} onUpdateComment={updateComment} onDeleteComment={deleteComment} members={project.members} currentUserId={user?.id} profile={profile} profileImage={profileImage} /></Suspense>}
      {modal && <Suspense fallback={null}><ActionModals modal={modal} setModal={setModal} addTask={addTask} addProject={addProject} updateProject={updateProject} deleteProject={deleteProject} project={project} members={project.members} taskStatus={taskStatus} onInvite={inviteMember} onRoleChange={updateMemberRole} onRemoveMember={removeMember} canDeleteProject={canDeleteProject} /></Suspense>}
      {menu === "top-profile" && <div className="floating-profile"><strong>{profile.name}</strong><span>{profile.email}</span><button onClick={() => { setMenu(""); setPage("Profile"); }}>Manage profile</button><button onClick={signOut}><LogOut size={14} />Sign out</button></div>}
      <Toaster position="bottom-right" richColors closeButton theme={theme} />
    </div>
  );
}

export default App;
