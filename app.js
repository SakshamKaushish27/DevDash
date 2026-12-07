const API_BASE = "https://api.github.com";
const LANGUAGE_COLORS = [
  "#6c63e8", "#33b58b", "#f3a45b", "#4d9ce6", "#e36b8b",
  "#9a73d1", "#d5b943", "#46b6bd", "#ed7855", "#8793a7",
];
const LANGUAGE_COLOR_MAP = {
  JavaScript: "#f1e05a",
  TypeScript: "#3178c6",
  Python: "#3572a5",
  Java: "#b07219",
  Go: "#00add8",
  Rust: "#dea584",
  "C++": "#f34b7d",
  C: "#555555",
  HTML: "#e34c26",
  CSS: "#663399",
  Ruby: "#701516",
  PHP: "#4f5d95",
  Swift: "#f05138",
  Kotlin: "#a97bff",
  Shell: "#89e051",
};

const elements = {
  form: document.querySelector("#search-form"),
  input: document.querySelector("#username-input"),
  searchButton: document.querySelector("#search-button"),
  alert: document.querySelector("#alert"),
  loading: document.querySelector("#loading-state"),
  profileCard: document.querySelector("#profile-card"),
  profileContent: document.querySelector("#profile-content"),
  repoList: document.querySelector("#repo-list"),
  repoCount: document.querySelector("#repo-count"),
  chartWrap: document.querySelector("#chart-wrap"),
  chartCanvas: document.querySelector("#language-chart"),
  languageLegend: document.querySelector("#language-legend"),
  activityList: document.querySelector("#activity-list"),
  goalForm: document.querySelector("#goal-form"),
  goalInput: document.querySelector("#goal-input"),
  goalList: document.querySelector("#goal-list"),
  goalProgress: document.querySelector("#goal-progress"),
  themeToggle: document.querySelector("#theme-toggle"),
};

let languageChart = null;
let currentRequest = 0;
let goals = loadGoals();

elements.form.addEventListener("submit", (event) => {
  event.preventDefault();
  searchUser(elements.input.value);
});

elements.themeToggle.addEventListener("click", toggleTheme);
elements.goalForm.addEventListener("submit", addGoal);
elements.goalList.addEventListener("change", handleGoalChange);
elements.goalList.addEventListener("click", handleGoalClick);
renderGoals();

const initialUsername = new URLSearchParams(window.location.search).get("user");
if (initialUsername) {
  elements.input.value = initialUsername;
  searchUser(initialUsername);
}

async function searchUser(rawUsername) {
  const username = rawUsername.trim().replace(/^@/, "");
  if (!username) {
    showError("Enter a GitHub username to get started.");
    elements.input.focus();
    return;
  }

  const requestId = ++currentRequest;
  setLoading(true);
  clearError();

  try {
    const [profile, repos, events] = await Promise.all([
      fetchGitHub(`/users/${encodeURIComponent(username)}`),
      fetchGitHub(`/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated`),
      fetchGitHub(`/users/${encodeURIComponent(username)}/events/public?per_page=30`),
    ]);

    if (requestId !== currentRequest) return;
    renderProfile(profile);
    renderRepositories(repos);
    renderLanguages(repos);
    renderActivity(events);
    elements.input.value = profile.login;
    const url = new URL(window.location.href);
    url.searchParams.set("user", profile.login);
    window.history.replaceState({}, "", url);
  } catch (error) {
    if (requestId !== currentRequest) return;
    if (error.status === 404) {
      showError(`We couldn’t find “${username}”. Check the spelling and try again.`);
    } else if (error.status === 403 || error.status === 429) {
      showError("GitHub’s public API rate limit has been reached. Please wait a little while and try again.");
    } else if (error instanceof TypeError || error.name === "AbortError") {
      showError("We couldn’t reach GitHub. Check your internet connection and try again.");
    } else {
      showError(error.message || "Something went wrong while loading this profile. Please try again.");
    }
  } finally {
    if (requestId === currentRequest) setLoading(false);
  }
}

async function fetchGitHub(path) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { Accept: "application/vnd.github+json" },
  });

  if (!response.ok) {
    const error = new Error(`GitHub returned an error (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

function setLoading(isLoading) {
  elements.loading.hidden = !isLoading;
  elements.searchButton.disabled = isLoading;
  elements.searchButton.querySelector("span").textContent = isLoading ? "Loading" : "Explore";
}

function showError(message) {
  elements.alert.textContent = message;
  elements.alert.hidden = false;
}

function clearError() {
  elements.alert.hidden = true;
  elements.alert.textContent = "";
}

function renderProfile(profile) {
  elements.profileCard.classList.add("has-profile");
  elements.profileContent.replaceChildren();

  const person = createElement("div", "profile-person");
  const avatar = document.createElement("img");
  avatar.className = "avatar";
  avatar.src = profile.avatar_url;
  avatar.alt = `${profile.login}'s avatar`;
  avatar.loading = "lazy";
  person.append(avatar);

  const copy = createElement("div", "profile-copy");
  const nameRow = createElement("div", "profile-name-row");
  nameRow.append(createElement("h2", "profile-name", profile.name || profile.login));
  nameRow.append(createElement("span", "profile-handle", `@${profile.login}`));
  copy.append(nameRow);

  if (profile.bio) copy.append(createElement("p", "profile-bio", profile.bio));

  const metadata = createElement("div", "profile-meta");
  if (profile.location) metadata.append(createMetaItem("location", profile.location));
  if (profile.company) metadata.append(createMetaItem("work", profile.company));
  if (profile.blog) {
    const website = normalizeUrl(profile.blog);
    if (website) {
      const link = createMetaItem("link", profile.blog, website);
      metadata.append(link);
    }
  }
  if (metadata.childElementCount) copy.append(metadata);
  person.append(copy);

  const stats = createElement("div", "profile-stats");
  stats.append(createStat(profile.public_repos, "repositories"));
  stats.append(createStat(profile.followers, "followers"));
  stats.append(createStat(profile.following, "following"));

  const githubLink = document.createElement("a");
  githubLink.className = "github-link";
  githubLink.href = profile.html_url;
  githubLink.target = "_blank";
  githubLink.rel = "noreferrer";
  githubLink.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 .9a11.2 11.2 0 0 0-3.54 21.83c.56.1.77-.24.77-.54v-2.1c-3.14.68-3.8-1.33-3.8-1.33-.5-1.3-1.25-1.65-1.25-1.65-1.02-.7.08-.69.08-.69 1.13.08 1.73 1.16 1.73 1.16 1 .1.56 2.25 3.56 1.6.1-.73.4-1.22.7-1.5-2.5-.28-5.12-1.25-5.12-5.56 0-1.23.44-2.24 1.16-3.03-.12-.28-.5-1.43.1-2.98 0 0 .94-.3 3.08 1.16a10.7 10.7 0 0 1 5.6 0c2.14-1.46 3.08-1.16 3.08-1.16.61 1.55.23 2.7.11 2.98.72.79 1.15 1.8 1.15 3.03 0 4.32-2.62 5.27-5.13 5.55.4.35.75 1.03.75 2.08v3.08c0 .3.2.65.78.54A11.2 11.2 0 0 0 12 .9Z"/></svg><span>View GitHub</span>';

  elements.profileContent.append(person, stats, githubLink);
}

function createMetaItem(iconName, text, href) {
  const item = href ? document.createElement("a") : document.createElement("span");
  item.className = "profile-meta-item";
  if (href) {
    item.href = href;
    item.target = "_blank";
    item.rel = "noreferrer";
    item.style.color = "inherit";
    item.style.textDecoration = "none";
  }
  const icons = {
    location: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"></path><circle cx="12" cy="10" r="2.5"></circle></svg>',
    work: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="14" rx="2"></rect><path d="M8 7V4h8v3M3 12h18m-11 0v2h4v-2"></path></svg>',
    link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.07 0l3-3A5 5 0 0 0 13 2.93l-1.72 1.72"></path><path d="M14 11a5 5 0 0 0-7.07 0l-3 3A5 5 0 0 0 11 21.07l1.72-1.72"></path></svg>',
  };
  item.innerHTML = icons[iconName];
  item.append(document.createTextNode(text));
  return item;
}

function createStat(value, label) {
  const stat = createElement("div", "profile-stat");
  stat.append(createElement("strong", "", formatNumber(value)));
  stat.append(createElement("span", "", label));
  return stat;
}

function renderRepositories(repositories) {
  const sortedRepos = [...repositories]
    .sort((a, b) => b.stargazers_count - a.stargazers_count)
    .slice(0, 5);
  elements.repoCount.textContent = repositories.length ? `(${formatNumber(repositories.length)})` : "";
  elements.repoList.replaceChildren();

  if (!repositories.length) {
    elements.repoList.append(createElement("p", "panel-empty", "This developer hasn’t published any public repositories yet."));
    return;
  }

  sortedRepos.forEach((repo) => {
    const item = createElement("div", "repo-item");
    const titleRow = createElement("div", "repo-title-row");
    const name = document.createElement("a");
    name.className = "repo-name";
    name.href = repo.html_url;
    name.target = "_blank";
    name.rel = "noreferrer";
    name.textContent = repo.name;
    titleRow.append(name);

    const stats = createElement("div", "repo-stats");
    stats.append(createRepoStat("star", repo.stargazers_count));
    stats.append(createRepoStat("fork", repo.forks_count));
    titleRow.append(stats);
    item.append(titleRow);

    if (repo.description) item.append(createElement("p", "repo-description", repo.description));
    if (repo.language) {
      const language = createElement("span", "repo-language");
      const dot = createElement("span", "language-dot");
      dot.style.setProperty("--dot-color", languageColor(repo.language));
      language.append(dot, document.createTextNode(repo.language));
      item.append(language);
    }
    elements.repoList.append(item);
  });
}

function createRepoStat(type, value) {
  const wrapper = createElement("span", "repo-stat");
  const icon = type === "star"
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"></path></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15v6m0-6a4 4 0 0 0-4-4H5a2 2 0 1 1 2-2V7a2 2 0 1 1 2 2v2m3 4a4 4 0 0 1 4-4h3a2 2 0 1 0-2-2V7a2 2 0 1 0-2 2v2"></path></svg>';
  wrapper.innerHTML = icon;
  wrapper.append(document.createTextNode(formatNumber(value)));
  return wrapper;
}

function renderLanguages(repositories) {
  const totals = new Map();
  repositories.forEach((repo) => {
    if (repo.language) totals.set(repo.language, (totals.get(repo.language) || 0) + 1);
  });
  const languages = [...totals.entries()].sort((a, b) => b[1] - a[1]);
  const colors = languages.map(([name], index) => LANGUAGE_COLOR_MAP[name] || LANGUAGE_COLORS[index % LANGUAGE_COLORS.length]);
  const labels = languages.map(([name]) => name);
  const values = languages.map(([, count]) => count);

  elements.languageLegend.replaceChildren();
  elements.chartWrap.classList.toggle("has-data", languages.length > 0);
  if (languageChart) {
    languageChart.destroy();
    languageChart = null;
  }

  if (languages.length && window.Chart) {
    languageChart = new Chart(elements.chartCanvas, {
      type: "doughnut",
      data: {
        labels,
        datasets: [{
          data: values,
          backgroundColor: colors,
          borderWidth: 3,
          borderColor: getComputedStyle(document.documentElement).getPropertyValue("--panel").trim(),
          hoverOffset: 5,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        cutout: "69%",
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label(context) {
                const total = context.dataset.data.reduce((sum, value) => sum + value, 0);
                return ` ${context.label}: ${Math.round((context.raw / total) * 100)}%`;
              },
            },
          },
        },
      },
    });
  }

  const total = values.reduce((sum, value) => sum + value, 0);
  languages.slice(0, 6).forEach(([name, count], index) => {
    const item = createElement("div", "legend-item");
    const dot = createElement("span", "language-dot");
    dot.style.setProperty("--dot-color", colors[index]);
    item.append(dot, createElement("span", "legend-name", name));
    item.append(createElement("span", "legend-share", `${Math.round((count / total) * 100)}%`));
    elements.languageLegend.append(item);
  });
}

function renderActivity(events) {
  elements.activityList.replaceChildren();
  const visibleEvents = events.filter((event) => activityDescription(event)).slice(0, 6);
  if (!visibleEvents.length) {
    elements.activityList.append(createElement("p", "panel-empty", "No recent public activity to show."));
    return;
  }

  visibleEvents.forEach((event) => {
    const description = activityDescription(event);
    const repoName = event.repo?.name || "a repository";
    const item = createElement("div", "activity-item");
    const icon = createElement("span", "activity-icon");
    icon.innerHTML = activityIcon(event.type);
    const copy = createElement("div", "activity-copy");
    const title = createElement("p", "activity-title");
    title.append(document.createTextNode(`${description} `));
    const repoLink = document.createElement("a");
    repoLink.className = "activity-repo";
    repoLink.href = `https://github.com/${repoName}`;
    repoLink.target = "_blank";
    repoLink.rel = "noreferrer";
    repoLink.textContent = repoName;
    title.append(repoLink);
    copy.append(title, createElement("span", "activity-time", relativeTime(event.created_at)));
    item.append(icon, copy);
    elements.activityList.append(item);
  });
}

function activityDescription(event) {
  const payload = event.payload || {};
  switch (event.type) {
    case "PushEvent": {
      const commits = payload.size || payload.commits?.length || 0;
      return `Pushed ${commits || "new"} ${commits === 1 ? "commit" : "commits"} to`;
    }
    case "PullRequestEvent":
      return `${capitalize(payload.action || "updated")} a pull request in`;
    case "IssuesEvent":
      return `${capitalize(payload.action || "updated")} an issue in`;
    case "IssueCommentEvent":
      return "Commented on an issue in";
    case "WatchEvent":
      return "Starred";
    case "ForkEvent":
      return "Forked";
    case "CreateEvent":
      return `Created a ${payload.ref_type || "new"} in`;
    case "ReleaseEvent":
      return "Published a release in";
    default:
      return null;
  }
}

function activityIcon(type) {
  const icons = {
    PushEvent: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m-5 5 5-5 5 5M5 20h14"></path></svg>',
    PullRequestEvent: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="6" r="2"></circle><circle cx="18" cy="18" r="2"></circle><path d="M6 8v10m12-2V8a4 4 0 0 0-4-4h-2m0 0 3-3m-3 3 3 3"></path></svg>',
    IssuesEvent: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 11v5m0-8h.01"></path></svg>',
    IssueCommentEvent: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-9.5a7.5 7.5 0 0 1 7.5-7.5h2a7.5 7.5 0 0 1 7.5 7.5Z"></path></svg>',
    WatchEvent: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"></path></svg>',
    ForkEvent: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V9a4 4 0 0 1 4-4h2m-6 10a4 4 0 0 0-4 4H6m6-4a4 4 0 0 1 4 4h2M12 5h.01M6 19h.01M18 19h.01"></path></svg>',
  };
  return icons[type] || '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"></circle><path d="M12 8v8m-4-4h8"></path></svg>';
}

function relativeTime(dateString) {
  const seconds = Math.round((new Date(dateString).getTime() - Date.now()) / 1000);
  const units = [
    ["year", 60 * 60 * 24 * 365],
    ["month", 60 * 60 * 24 * 30],
    ["week", 60 * 60 * 24 * 7],
    ["day", 60 * 60 * 24],
    ["hour", 60 * 60],
    ["minute", 60],
  ];
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return formatter.format(Math.round(seconds / size), unit);
  }
  return "just now";
}

function createElement(tag, className = "", text = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = String(text);
  return element;
}

function languageColor(language) {
  return LANGUAGE_COLOR_MAP[language] || LANGUAGE_COLORS[languageHash(language) % LANGUAGE_COLORS.length];
}

function languageHash(language) {
  return [...language].reduce((hash, character) => hash + character.charCodeAt(0), 0);
}

function formatNumber(value) {
  return new Intl.NumberFormat().format(value || 0);
}

function normalizeUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value.startsWith("http") ? value : `https://${value}`);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function toggleTheme() {
  const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = nextTheme;
  elements.themeToggle.setAttribute("aria-label", `Switch to ${nextTheme === "dark" ? "light" : "dark"} mode`);
  try {
    localStorage.setItem("devdash-theme", nextTheme);
  } catch {
    showError("Your theme changed, but this browser couldn’t save the preference.");
  }
  if (languageChart) {
    languageChart.data.datasets[0].borderColor = getComputedStyle(document.documentElement).getPropertyValue("--panel").trim();
    languageChart.update();
  }
}

function loadGoals() {
  try {
    const savedGoals = JSON.parse(localStorage.getItem("devdash-goals") || "[]");
    return Array.isArray(savedGoals)
      ? savedGoals.filter((goal) => goal && typeof goal.id === "string" && typeof goal.text === "string").slice(0, 100)
      : [];
  } catch {
    return [];
  }
}

function saveGoals() {
  try {
    localStorage.setItem("devdash-goals", JSON.stringify(goals));
    clearError();
    return true;
  } catch {
    showError("Your goals couldn’t be saved in this browser. Check your storage settings.");
    return false;
  }
}

function addGoal(event) {
  event.preventDefault();
  const text = elements.goalInput.value.trim();
  if (!text) {
    elements.goalInput.focus();
    return;
  }
  goals.unshift({ id: createGoalId(), text, completed: false });
  if (goals.length > 100) goals = goals.slice(0, 100);
  elements.goalInput.value = "";
  saveGoals();
  renderGoals();
}

function handleGoalChange(event) {
  if (!event.target.matches(".goal-check")) return;
  const goal = goals.find((item) => item.id === event.target.dataset.goalId);
  if (!goal) return;
  goal.completed = event.target.checked;
  saveGoals();
  renderGoals();
}

function handleGoalClick(event) {
  const button = event.target.closest(".delete-goal");
  if (!button) return;
  goals = goals.filter((goal) => goal.id !== button.dataset.goalId);
  saveGoals();
  renderGoals();
}

function renderGoals() {
  elements.goalList.replaceChildren();
  goals.forEach((goal) => {
    const item = createElement("li", `goal-item${goal.completed ? " is-complete" : ""}`);
    const checkbox = document.createElement("input");
    checkbox.className = "goal-check";
    checkbox.type = "checkbox";
    checkbox.checked = Boolean(goal.completed);
    checkbox.dataset.goalId = goal.id;
    checkbox.setAttribute("aria-label", `Mark "${goal.text}" ${goal.completed ? "incomplete" : "complete"}`);
    const text = createElement("span", "goal-text", goal.text);
    const remove = document.createElement("button");
    remove.className = "delete-goal";
    remove.type = "button";
    remove.dataset.goalId = goal.id;
    remove.setAttribute("aria-label", `Delete goal: ${goal.text}`);
    remove.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15"></path></svg>';
    item.append(checkbox, text, remove);
    elements.goalList.append(item);
  });
  const completed = goals.filter((goal) => goal.completed).length;
  elements.goalProgress.textContent = `${completed} / ${goals.length}`;
}

function createGoalId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
