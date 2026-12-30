import React, { useEffect, useMemo, useRef, useState } from "react";
import "./App.css";

const STORAGE_KEY = "todo-list-groups-v1";

function getTodayKey() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function createId() {
  if (window.crypto && window.crypto.randomUUID) {
    return window.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function readSavedGroups() {
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (!saved) return { groups: [], notice: "" };

  try {
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) {
      throw new Error("저장된 할 일 형식이 배열이 아닙니다.");
    }

    const groups = parsed
      .filter((group) => group && typeof group.id === "string" && /^\d{4}-\d{2}-\d{2}$/.test(group.date) && Array.isArray(group.tasks))
      .map((group) => ({
        id: group.id,
        date: group.date,
        tasks: group.tasks
          .filter((task) => task && typeof task.id === "string" && typeof task.text === "string")
          .map((task) => ({
            id: task.id,
            text: task.text,
            completed: Boolean(task.completed),
          })),
      }))
      .filter((group) => group.tasks.length > 0);

    return { groups, notice: "" };
  } catch (error) {
    console.error("저장된 할 일을 읽지 못했습니다.", error);
    return {
      groups: [],
      notice: "저장된 할 일을 읽지 못해 새 목록으로 시작합니다.",
    };
  }
}

function formatDate(dateKey) {
  const date = new Date(`${dateKey}T00:00:00`);
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
  }).format(date);
}

function getDateHint(dateKey) {
  if (dateKey === getTodayKey()) return "오늘";
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = [
    yesterday.getFullYear(),
    String(yesterday.getMonth() + 1).padStart(2, "0"),
    String(yesterday.getDate()).padStart(2, "0"),
  ].join("-");
  return dateKey === yesterdayKey ? "어제" : "";
}

function Icon({ name, size = 20 }) {
  const paths = {
    plus: <path d="M12 5v14M5 12h14" />,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /></>,
    save: <><path d="M5 3h12l4 4v14H3V3z" /><path d="M7 3v6h10V3M7 21v-8h10v8" /></>,
    trash: <><path d="M3 6h18M8 6V4h8v2M19 6l-1 15H6L5 6M10 11v6M14 11v6" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    list: <><path d="M9 6h11M9 12h11M9 18h11" /><path d="m3 6 1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2" /></>,
    sparkle: <><path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z" /><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" /></>,
  };

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

function App() {
  const [initialStorage] = useState(readSavedGroups);
  const [groups, setGroups] = useState(initialStorage.groups);
  const [storageNotice, setStorageNotice] = useState(initialStorage.notice);
  const [search, setSearch] = useState("");
  const [selectedDate, setSelectedDate] = useState(getTodayKey);
  const [pendingTask, setPendingTask] = useState(null);
  const [editingGroupId, setEditingGroupId] = useState(null);
  const [editDraft, setEditDraft] = useState({});
  const [inputError, setInputError] = useState("");
  const pendingInputRef = useRef(null);
  const pendingId = pendingTask ? pendingTask.id : null;

  useEffect(() => {
    try {
      const savedGroups = groups.filter((group) => group.tasks.length > 0);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(savedGroups));
      setStorageNotice("");
    } catch (error) {
      console.error("할 일을 브라우저에 저장하지 못했습니다.", error);
      setStorageNotice("브라우저 저장 공간에 기록하지 못했습니다. 저장 공간 설정을 확인해 주세요.");
    }
  }, [groups]);

  useEffect(() => {
    if (pendingId) pendingInputRef.current?.focus();
  }, [pendingId]);

  const totalTasks = groups.reduce((count, group) => count + group.tasks.length, 0);
  const completedTasks = groups.reduce(
    (count, group) => count + group.tasks.filter((task) => task.completed).length,
    0,
  );
  const searchTerm = search.trim().toLocaleLowerCase("ko");

  const visibleGroups = useMemo(() => {
    return [...groups]
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((group) => ({
        ...group,
        visibleTasks: group.tasks.filter((task) =>
          task.text.toLocaleLowerCase("ko").includes(searchTerm),
        ),
      }))
      .filter((group) => group.visibleTasks.length > 0);
  }, [groups, searchTerm]);

  function startNewTask() {
    if (pendingTask) {
      pendingInputRef.current?.focus();
      return;
    }

    const group = groups.find((item) => item.date === selectedDate);
    const groupId = group ? group.id : createId();

    if (!group) {
      setGroups((current) => [...current, { id: groupId, date: selectedDate, tasks: [] }]);
    }

    setSearch("");
    setEditingGroupId(null);
    setInputError("");
    setPendingTask({ id: createId(), groupId, text: "" });
  }

  function cancelNewTask() {
    if (!pendingTask) return;
    const groupId = pendingTask.groupId;
    setGroups((current) =>
      current.filter((group) => group.id !== groupId || group.tasks.length > 0),
    );
    setPendingTask(null);
    setInputError("");
  }

  function saveNewTask(event) {
    event.preventDefault();
    if (!pendingTask) return;

    const text = pendingTask.text.trim();
    if (!text) {
      setInputError("할 일 내용을 입력해 주세요.");
      pendingInputRef.current?.focus();
      return;
    }

    const newTask = { id: pendingTask.id, text, completed: false };
    setGroups((current) =>
      current.map((group) =>
        group.id === pendingTask.groupId
          ? { ...group, tasks: [...group.tasks, newTask] }
          : group,
      ),
    );
    setPendingTask(null);
    setInputError("");
  }

  function beginEdit(group) {
    setEditingGroupId(group.id);
    setEditDraft(
      Object.fromEntries(group.tasks.map((task) => [task.id, task.text])),
    );
    setInputError("");
  }

  function cancelEdit() {
    setEditingGroupId(null);
    setEditDraft({});
    setInputError("");
  }

  function saveEdit(group) {
    const updates = group.tasks.map((task) => ({
      ...task,
      text: (editDraft[task.id] ?? task.text).trim(),
    }));

    if (updates.some((task) => !task.text)) {
      setInputError("비어 있는 할 일이 있어요. 내용을 입력하거나 삭제해 주세요.");
      return;
    }

    setGroups((current) =>
      current.map((item) => item.id === group.id ? { ...item, tasks: updates } : item),
    );
    setEditingGroupId(null);
    setEditDraft({});
    setInputError("");
  }

  function toggleTask(groupId, taskId) {
    setGroups((current) =>
      current.map((group) => group.id !== groupId
        ? group
        : {
            ...group,
            tasks: group.tasks.map((task) =>
              task.id === taskId ? { ...task, completed: !task.completed } : task,
            ),
          }),
    );
  }

  function deleteTask(groupId, taskId) {
    const group = groups.find((item) => item.id === groupId);
    if (!group) return;

    if (group.tasks.length === 1) {
      setGroups((current) => current.filter((item) => item.id !== groupId));
      if (editingGroupId === groupId) cancelEdit();
      return;
    }

    setGroups((current) =>
      current.map((item) => item.id === groupId
        ? { ...item, tasks: item.tasks.filter((task) => task.id !== taskId) }
        : item),
    );
    setEditDraft((current) => {
      const next = { ...current };
      delete next[taskId];
      return next;
    });
  }

  return (
    <div className="app-shell">
      <header className="app-header navbar">
        <a className="brand navbar-brand" href="#top" aria-label="오늘의 할 일 홈">
          <span className="brand-icon"><Icon name="list" size={21} /></span>
          <span>day<span className="brand-dot">.</span>list</span>
        </a>
        <div className="header-caption">하루를 정리하는 작은 습관</div>
        <div className="header-status">
          <span className="status-dot" />
          브라우저에 자동 저장
        </div>
      </header>

      <main className="main container-xl" id="top">
        <section className="welcome d-flex align-items-center justify-content-between">
          <div className="welcome-copy">
            <p className="eyebrow"><Icon name="sparkle" size={15} /> YOUR DAILY SPACE</p>
            <h1>오늘도 하나씩,<br /><span>차근차근.</span></h1>
            <p className="welcome-subtitle">해야 할 일을 적고, 작은 완료를 쌓아보세요.</p>
          </div>
          <div className="progress-card card border-0 shadow-sm" aria-label={`전체 ${totalTasks}개 중 ${completedTasks}개 완료`}>
            <div className="progress-ring" style={{ "--progress": totalTasks ? `${(completedTasks / totalTasks) * 100}%` : "0%" }}>
              <span>{totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0}<small>%</small></span>
            </div>
            <div>
              <strong>오늘의 진행률</strong>
              <p>{completedTasks}개 완료 <span>/</span> {totalTasks}개 할 일</p>
            </div>
          </div>
        </section>

        <section className="toolbar" aria-label="할 일 도구">
          <label className="search-box">
            <Icon name="search" size={19} />
            <span className="sr-only">메모 검색</span>
            <input
              className="form-control"
              type="search"
              placeholder="메모 검색"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {search && (
              <button
                type="button"
                className="clear-search"
                aria-label="검색어 지우기"
                onClick={() => setSearch("")}
              >
                <Icon name="close" size={17} />
              </button>
            )}
          </label>
          <div className="add-controls">
            <label className="date-picker">
              <Icon name="calendar" size={18} />
              <span className="sr-only">할 일 날짜 선택</span>
              <input
                className="form-control form-control-sm"
                aria-label="할 일 날짜 선택"
                type="date"
                value={selectedDate}
                onChange={(event) => setSelectedDate(event.target.value)}
              />
            </label>
            <button className="btn btn-primary primary-button" type="button" onClick={startNewTask} disabled={Boolean(pendingTask)}>
              <Icon name="plus" size={19} />
              새 할 일
            </button>
          </div>
        </section>

        {storageNotice && <p className="storage-notice" role="status">{storageNotice}</p>}

        <section className="task-section" aria-label="날짜별 할 일 목록">
          <div className="list-heading">
            <div>
              <p className="eyebrow">MY CHECKLIST</p>
              <h2>{searchTerm ? "검색 결과" : "할 일 목록"}</h2>
            </div>
            <span className="list-count">{searchTerm ? `${visibleGroups.reduce((sum, group) => sum + group.visibleTasks.length, 0)}개 찾음` : `${groups.length}일 기록`}</span>
          </div>

          {visibleGroups.length === 0 && !pendingTask && (
            <div className="empty-state card">
              <div className="empty-illustration"><Icon name={searchTerm ? "search" : "list"} size={30} /></div>
              <h3>{searchTerm ? "검색 결과가 없어요" : "아직 등록된 할 일이 없어요"}</h3>
              <p>{searchTerm ? "다른 단어로 검색해 보세요." : "새 할 일을 눌러 첫 번째 목록을 만들어보세요."}</p>
              {!searchTerm && (
                <button className="btn btn-primary empty-add-button" type="button" onClick={startNewTask}>
                  <Icon name="plus" size={17} /> 첫 할 일 적기
                </button>
              )}
            </div>
          )}

          {visibleGroups.map((group) => {
            const isEditing = editingGroupId === group.id;
            const groupCompleted = group.tasks.filter((task) => task.completed).length;
            const pendingForGroup = pendingTask && pendingTask.groupId === group.id && !searchTerm;

            return (
              <article className="task-card card shadow-sm" key={group.id}>
                <header className="task-card-header card-header">
                  <div className="date-heading">
                    <div className="date-icon"><Icon name="calendar" size={18} /></div>
                    <div>
                      <h3>{formatDate(group.date)}</h3>
                      {getDateHint(group.date) && <span className="date-hint">{getDateHint(group.date)}</span>}
                    </div>
                    <span className="task-total badge rounded-pill text-bg-light">{group.tasks.length}개</span>
                  </div>
                  <div className="card-actions">
                    {isEditing ? (
                      <>
                        <button className="text-button quiet-button btn btn-light btn-sm" type="button" onClick={cancelEdit}>
                          취소
                        </button>
                        <button className="text-button save-button btn btn-primary btn-sm" type="button" onClick={() => saveEdit(group)}>
                          <Icon name="save" size={16} /> 저장
                        </button>
                      </>
                    ) : (
                      <button
                        className="text-button edit-button btn btn-outline-secondary btn-sm"
                        type="button"
                        onClick={() => beginEdit(group)}
                        disabled={Boolean(editingGroupId) || Boolean(pendingTask)}
                      >
                        <Icon name="edit" size={16} /> 수정
                      </button>
                    )}
                  </div>
                </header>

                <div className="task-list">
                  {group.visibleTasks.map((task) => (
                    <div className={`task-row ${task.completed ? "task-completed" : ""} ${isEditing ? "task-editing" : ""}`} key={task.id}>
                      {isEditing ? (
                        <>
                          <span className={`task-check static-check btn p-0 ${task.completed ? "checked" : ""}`}>
                            {task.completed && <Icon name="check" size={14} />}
                          </span>
                          <input
                            className="edit-input form-control form-control-sm"
                            aria-label="할 일 수정"
                            value={editDraft[task.id] ?? task.text}
                            onChange={(event) => setEditDraft((current) => ({ ...current, [task.id]: event.target.value }))}
                          />
                        </>
                      ) : (
                        <>
                          <button
                            className={`task-check btn p-0 ${task.completed ? "checked" : ""}`}
                            type="button"
                            aria-label={task.completed ? `${task.text} 완료 취소` : `${task.text} 완료`}
                            aria-pressed={task.completed}
                            onClick={() => toggleTask(group.id, task.id)}
                          >
                            {task.completed && <Icon name="check" size={14} />}
                          </button>
                          <span className="task-text">{task.text}</span>
                        </>
                      )}
                      <button
                        className="delete-button btn btn-sm"
                        type="button"
                        aria-label={`${task.text || "할 일"} 삭제`}
                        onClick={() => deleteTask(group.id, task.id)}
                      >
                        <Icon name="trash" size={17} />
                      </button>
                    </div>
                  ))}

                  {pendingForGroup && (
                    <form className="task-row pending-row" onSubmit={saveNewTask}>
                      <span className="task-check static-check pending-check btn p-0"><Icon name="plus" size={14} /></span>
                      <input
                        ref={pendingInputRef}
                        className="edit-input new-task-input form-control form-control-sm"
                        aria-label="새 할 일 입력"
                        placeholder="할 일을 입력하세요"
                        value={pendingTask.text}
                        onChange={(event) => {
                          setPendingTask((current) => ({ ...current, text: event.target.value }));
                          setInputError("");
                        }}
                      />
                      <button className="row-save btn btn-light btn-sm" type="submit" aria-label="할 일 추가">
                        <Icon name="check" size={17} />
                      </button>
                      <button className="delete-button btn btn-sm" type="button" aria-label="새 할 일 취소" onClick={cancelNewTask}>
                        <Icon name="close" size={17} />
                      </button>
                    </form>
                  )}
                </div>

                <footer className="task-card-footer card-footer">
                  <span>{groupCompleted}개 완료 <i /> {group.tasks.length}개 중</span>
                  <span className="footer-progress">{group.tasks.length ? Math.round((groupCompleted / group.tasks.length) * 100) : 0}%</span>
                </footer>
              </article>
            );
          })}

          {pendingTask && !visibleGroups.some((group) => group.id === pendingTask.groupId) && !searchTerm && (
            <article className="task-card new-card card shadow-sm">
              <header className="task-card-header card-header">
                <div className="date-heading">
                  <div className="date-icon"><Icon name="calendar" size={18} /></div>
                  <div><h3>{formatDate(selectedDate)}</h3><span className="date-hint">새 목록</span></div>
                </div>
                <button className="text-button quiet-button btn btn-light btn-sm" type="button" onClick={cancelNewTask}>취소</button>
              </header>
              <form className="task-row pending-row new-card-row" onSubmit={saveNewTask}>
                <span className="task-check static-check pending-check btn p-0"><Icon name="plus" size={14} /></span>
                <input
                  ref={pendingInputRef}
                  className="edit-input new-task-input form-control form-control-sm"
                  aria-label="새 할 일 입력"
                  placeholder="할 일을 입력하세요"
                  value={pendingTask.text}
                  onChange={(event) => {
                    setPendingTask((current) => ({ ...current, text: event.target.value }));
                    setInputError("");
                  }}
                />
                <button className="row-save btn btn-light btn-sm" type="submit" aria-label="할 일 추가">
                  <Icon name="check" size={17} />
                </button>
                <button className="delete-button btn btn-sm" type="button" aria-label="새 할 일 취소" onClick={cancelNewTask}>
                  <Icon name="close" size={17} />
                </button>
              </form>
            </article>
          )}

          {searchTerm && visibleGroups.length === 0 && (
            <div className="search-hint">검색어: <strong>{search}</strong></div>
          )}

          {inputError && <p className="input-error" role="alert">{inputError}</p>}

          {groups.length > 0 && !pendingTask && !searchTerm && (
            <button className="add-another-button btn btn-outline-secondary" type="button" onClick={startNewTask}>
              <Icon name="plus" size={18} /> 이 날에 할 일 더 추가
            </button>
          )}
        </section>
      </main>

      <footer className="app-footer">
        <span>day.list</span>
        <span>작은 체크가 모여 좋은 하루가 됩니다.</span>
      </footer>
    </div>
  );
}

export default App;
