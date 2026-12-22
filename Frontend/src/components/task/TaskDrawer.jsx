import React, { useEffect, useState } from "react";
import { CheckCheck, Pencil, Save, Trash2, X } from "lucide-react";
import { Avatar, AvatarStack } from "../common/Avatar.jsx";
import { Tag } from "../common/Tag.jsx";
import Modal from "../ui/Modal.jsx";

export default function TaskDrawer({
  selectedTask,
  close,
  comments,
  commentText,
  setCommentText,
  addComment,
  onUpdateTask,
  onDeleteTask,
  onUpdateComment,
  onDeleteComment,
  members,
  currentUserId,
  profile,
  profileImage,
}) {
  const [editingComment, setEditingComment] = useState("");
  const [commentDraft, setCommentDraft] = useState("");
  const [editingDetails, setEditingDetails] = useState(false);
  const [titleDraft, setTitleDraft] = useState(selectedTask?.title || "");
  const [descriptionDraft, setDescriptionDraft] = useState(selectedTask?.description || "");
  useEffect(() => {
    setTitleDraft(selectedTask?.title || "");
    setDescriptionDraft(selectedTask?.description || "");
    setEditingDetails(false);
    setEditingComment("");
  }, [selectedTask?.id, selectedTask?.title, selectedTask?.description]);
  if (!selectedTask) return null;

  const updateField = async (field, value) => {
    try {
      await onUpdateTask(selectedTask.id, { [field]: value });
    } catch {
      // The parent surfaces API errors to the user.
    }
  };
  const dueDate = selectedTask.due_date ? String(selectedTask.due_date).slice(0, 10) : "";

  return <Modal title="Task details" onClose={close} wide>
    <div className="task-detail">
      <div className="task-detail-main">
        <div className="detail-eyebrow">
          <Tag>{selectedTask.tag}</Tag>
          <span className={`priority priority-${selectedTask.priority.toLowerCase()}`}><span />{selectedTask.priority} priority</span>
        </div>
        {editingDetails
          ? <form className="task-edit-form" onSubmit={async (event) => {
            event.preventDefault();
            try {
              await onUpdateTask(selectedTask.id, { title: titleDraft.trim(), description: descriptionDraft.trim() });
              setEditingDetails(false);
            } catch {
              // The parent displays the error.
            }
          }}>
            <label>Task title<input value={titleDraft} onChange={(event) => setTitleDraft(event.target.value)} minLength="3" required /></label>
            <label>Description<textarea value={descriptionDraft} onChange={(event) => setDescriptionDraft(event.target.value)} rows="4" /></label>
            <div><button className="button button-quiet button-small" type="button" onClick={() => setEditingDetails(false)}><X size={13} />Cancel</button><button className="button button-dark button-small" type="submit"><Save size={13} />Save details</button></div>
          </form>
          : <><div className="detail-title-row"><h2 className="detail-title">{selectedTask.title}</h2><button className="detail-edit-button" type="button" onClick={() => setEditingDetails(true)} aria-label="Edit task details"><Pencil size={14} /></button></div><p className="detail-description">{selectedTask.description || "No description yet. Add some context to help your team move this task forward."}</p></>}
        <div className="detail-section">
          <h3>Comments <span>{(comments[selectedTask.id] || []).length}</span></h3>
          <div className="comment-list">
            {(comments[selectedTask.id] || []).map((comment) => {
              const isOwner = String(comment.user_id) === String(currentUserId);
              const isEditing = editingComment === comment.id;
              const commenterName = comment.full_name || "Team member";
              return <div className="comment-item" key={comment.id}>
                <Avatar person={{
                  name: commenterName,
                  initials: commenterName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase(),
                  avatarUrl: comment.avatar_url,
                }} />
                <div className="comment-body">
                  <p><strong>{commenterName}</strong><span> · {comment.created_at ? new Date(comment.created_at).toLocaleString() : "just now"}</span></p>
                  {isEditing
                    ? <form className="comment-edit-form" onSubmit={async (event) => {
                      event.preventDefault();
                      try {
                        await onUpdateComment(comment, commentDraft.trim());
                        setEditingComment("");
                      } catch {
                        // The parent displays the error.
                      }
                    }}>
                      <textarea value={commentDraft} onChange={(event) => setCommentDraft(event.target.value)} aria-label="Edit comment" required />
                      <div>
                        <button className="button button-quiet button-small" type="button" onClick={() => setEditingComment("")}>Cancel</button>
                        <button className="button button-dark button-small" type="submit">Save</button>
                      </div>
                    </form>
                    : <div className="comment-bubble">{comment.content}</div>}
                  {isOwner && !isEditing && <div className="comment-actions">
                    <button type="button" aria-label="Edit comment" onClick={() => { setEditingComment(comment.id); setCommentDraft(comment.content); }}><Pencil size={12} />Edit</button>
                    <button type="button" aria-label="Delete comment" onClick={() => onDeleteComment(comment)}><Trash2 size={12} />Delete</button>
                  </div>}
                </div>
              </div>;
            })}
            {(comments[selectedTask.id] || []).length === 0 && <p className="muted">No comments yet. Start the conversation.</p>}
          </div>
          <form className="comment-form" onSubmit={addComment}>
            <Avatar person={{
              name: profile.name,
              initials: profile.name?.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase(),
              avatarUrl: profileImage,
            }} />
            <input value={commentText} onChange={(event) => setCommentText(event.target.value)} placeholder="Leave a comment..." aria-label="Leave a comment" />
            <button className="button button-dark button-small" type="submit">Send</button>
          </form>
        </div>
      </div>
      <aside className="detail-sidebar">
        <label>Status
          <select value={selectedTask.status} onChange={(event) => updateField("status", event.target.value)}>
            <option>To do</option><option>In progress</option><option>In review</option><option>Done</option>
          </select>
        </label>
        <label>Assignee
          <div className="assignee-detail">
            <AvatarStack ids={selectedTask.assignees} />
            <select aria-label="Assign task" value={selectedTask.assignee_id || ""} onChange={(event) => updateField("assignee_id", event.target.value || null)}>
              <option value="">Unassigned</option>
              {members.map((member) => <option value={member.id} key={member.id}>{member.name}</option>)}
            </select>
          </div>
        </label>
        <label>Due date
          <input className="task-due-input" type="date" value={dueDate} onChange={(event) => updateField("due_date", event.target.value || null)} />
        </label>
        <label>Priority
          <select value={selectedTask.priority} onChange={(event) => updateField("priority", event.target.value)}>
            <option>Low</option><option>Medium</option><option>High</option><option>Urgent</option>
          </select>
        </label>
        <label>Checklist
          <div className="detail-value"><CheckCheck size={15} />{selectedTask.checklist || "No checklist"}</div>
        </label>
        <button className="button button-outline delete-task-button" type="button" onClick={() => onDeleteTask(selectedTask)}><Trash2 size={14} />Delete task</button>
      </aside>
    </div>
  </Modal>;
}
