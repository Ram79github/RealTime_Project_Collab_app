import React, { useState } from "react";
import { ArrowDown, CalendarDays, Check, ChevronDown, ChevronRight, LayoutGrid, ListTodo, MessageCircle, MoreHorizontal, Plus, Search, Settings2, SlidersHorizontal, Users } from "lucide-react";
import { columns } from "../../data/mockData.js";
import { AvatarStack } from "../common/Avatar.jsx";
import { Tag } from "../common/Tag.jsx";

export default function Board({ project, tasks, search, setSearch, filter, setFilter, onAdd, onSelectTask, onMoveTask, onShare, onEditProject, canManageProject }) {
  const [tab, setTab] = useState("Board");
  const [dragged, setDragged] = useState(null);
  const [assignee, setAssignee] = useState("all");
  const [sortMode, setSortMode] = useState("due");
  const visibleTasks = tasks
    .filter((task) => assignee === "all" || String(task.assignee_id || "") === assignee)
    .slice()
    .sort((first, second) => {
      if (sortMode === "due") {
        const firstDate = first.due_date ? new Date(first.due_date).getTime() : Number.POSITIVE_INFINITY;
        const secondDate = second.due_date ? new Date(second.due_date).getTime() : Number.POSITIVE_INFINITY;
        return firstDate - secondDate;
      }
      return new Date(second.created_at || 0).getTime() - new Date(first.created_at || 0).getTime();
    });
  return <div className="page-content board-page">
    <div className="board-heading"><div><div className="project-crumb"><span className={`project-dot ${project.color}`}>{project.icon}</span><span>Projects</span><ChevronRight size={14} /><span>{project.name}</span></div><div className="board-title-row"><h1>{project.name}</h1><span className={`status-pill status-${project.status || "active"}`}><i />{project.status || "Active"}</span></div><p className="muted">{project.description || "No project description yet."}</p></div><div className="board-title-actions"><AvatarStack ids={project.members} /><button className="button button-outline" onClick={onShare}><Users size={15} />Share</button><button className="button button-primary" onClick={onAdd}><Plus size={16} />Add task</button></div></div>
    <div className="board-tabs"><button className={tab === "Board" ? "selected" : ""} onClick={() => setTab("Board")}><LayoutGrid size={15} />Board</button><button className={tab === "List" ? "selected" : ""} onClick={() => setTab("List")}><ListTodo size={15} />List</button><button className={tab === "Timeline" ? "selected" : ""} onClick={() => setTab("Timeline")}><CalendarDays size={15} />Timeline</button><div className="tab-spacer" />{canManageProject && <button className="board-tab-settings" onClick={onEditProject}><Settings2 size={15} />Project settings</button>}</div>
    <div className="board-toolbar"><div className="board-filters"><div className="board-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a task..." /></div><div className="filter-wrap"><SlidersHorizontal size={15} /><select value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filter by priority"><option>All tasks</option><option>Urgent</option><option>High</option><option>Medium</option><option>Low</option></select><ChevronDown size={13} /></div><label className="filter-person"><Users size={14} /><select value={assignee} onChange={(event) => setAssignee(event.target.value)} aria-label="Filter by assignee"><option value="all">All assignees</option>{project.members.map((member) => <option value={member.id} key={member.id}>{member.name}</option>)}</select><ChevronDown size={13} /></label></div><button className="sort-button" onClick={() => setSortMode((current) => current === "due" ? "newest" : "due")} aria-label={`Sort by ${sortMode === "due" ? "newest" : "due date"}`}><ArrowDown size={14} />{sortMode === "due" ? "Due date" : "Newest"}</button></div>
    {tab === "Board" ? <div className="kanban-board">{columns.map((column) => {
      const columnTasks = visibleTasks.filter((task) => task.status === column);
      return <section className={`kanban-column column-${column.toLowerCase().replace(" ", "-")}`} key={column} onDragOver={(event) => event.preventDefault()} onDrop={() => { if (dragged) onMoveTask(dragged, column); setDragged(null); }}><div className="column-heading"><div><span className="column-status-dot" /><h2>{column}</h2><span className="column-count">{columnTasks.length}</span></div><button className="icon-button" onClick={onAdd} aria-label={`Add task to ${column}`}><Plus size={16} /></button></div><div className="task-list">{columnTasks.map((task) => <TaskCard key={task.id} task={task} onClick={() => onSelectTask(task)} onDragStart={() => setDragged(task.id)} />)}<button className="add-task-inline" onClick={onAdd}><Plus size={15} />Add a task</button></div></section>;
    })}</div> : tab === "List" ? <div className="list-view">{visibleTasks.length === 0 ? <EmptySearch /> : visibleTasks.map((task) => <button className="list-task" key={task.id} onClick={() => onSelectTask(task)}><span className={`column-status-dot ${task.status.toLowerCase().replace(" ", "-")}`} /><strong>{task.title}</strong><Tag>{task.tag}</Tag><span className="list-status">{task.status}</span><AvatarStack ids={task.assignees} /><span className="list-date">{task.due}</span></button>)}</div> : <div className="timeline-empty"><CalendarDays size={24} /><h3>Timeline view</h3><p>Use the board or list view to organize tasks by status.</p><button className="button button-outline" onClick={onAdd}><Plus size={15} />Add a task</button></div>}
  </div>;
}

function TaskCard({ task, onClick, onDragStart }) {
  return <article className="task-card" draggable onDragStart={onDragStart} onClick={onClick}><div className="task-card-top"><Tag>{task.tag}</Tag><button className={`priority priority-${task.priority.toLowerCase()}`} aria-label={`${task.priority} priority`} onClick={(event) => event.stopPropagation()}><span /></button></div><h3>{task.title}</h3><p className="task-description">{task.description}</p>{task.checklist && <div className="checklist-progress"><Check size={13} /><span>{task.checklist} subtasks</span><div className="mini-progress"><i style={{ width: `${Number(task.checklist.split("/")[0]) / Number(task.checklist.split("/")[1]) * 100}%` }} /></div></div>}<div className="task-card-footer"><div className="task-meta-left"><span className="task-date"><CalendarDays size={13} />{task.due}</span>{task.comments > 0 && <span className="comment-count"><MessageCircle size={13} />{task.comments}</span>}</div><AvatarStack ids={task.assignees} limit={3} /></div></article>;
}

function EmptySearch() {
  return <div className="empty-column"><Search size={18} /><span>No tasks match these filters</span></div>;
}
