"use strict";

// 테마 버튼 → 테마 상태 → 문서 색상
const themeButton = document.querySelector("#theme");
const themeKey = "km-intro-theme";
let theme = "light";
try {
  if (localStorage.getItem(themeKey) === "dark") theme = "dark";
} catch { /* 저장소를 사용할 수 없으면 기본 테마로 시작한다. */ }

function showTheme() {
  document.documentElement.dataset.theme = theme;
  themeButton.setAttribute("aria-pressed", String(theme === "dark"));
}
themeButton.addEventListener("click", () => {
  theme = theme === "light" ? "dark" : "light";
  showTheme();
  try { localStorage.setItem(themeKey, theme); } catch { /* 현재 화면에는 적용된다. */ }
});
showTheme();

// 모바일 메뉴와 스크롤
const menu = document.querySelector("#menu");
const links = document.querySelector("#links");
function closeMenu() {
  links.classList.remove("active");
  menu.setAttribute("aria-expanded", "false");
  menu.setAttribute("aria-label", "메뉴 열기");
}
menu.addEventListener("click", () => {
  const open = links.classList.toggle("active");
  menu.setAttribute("aria-expanded", String(open));
  menu.setAttribute("aria-label", open ? "메뉴 닫기" : "메뉴 열기");
});
document.querySelectorAll("nav a").forEach(link => link.addEventListener("click", closeMenu));
window.matchMedia("(min-width: 768px)").addEventListener("change", closeMenu);
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && links.classList.contains("active")) {
    closeMenu();
    menu.focus();
  }
});

const header = document.querySelector("header");
const topButton = document.querySelector("#top");
function showScrollControls() {
  header.classList.toggle("scrolled", window.scrollY >= 60);
  topButton.hidden = window.scrollY < 300;
}
window.addEventListener("scroll", showScrollControls, { passive: true });
topButton.addEventListener("click", () => {
  document.querySelector(".brand").focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
});
showScrollControls();

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(({ isIntersecting, target }) => {
      if (isIntersecting) {
        target.classList.add("entered");
        observer.unobserve(target);
      }
    });
  }, { threshold: 0.2 });
  document.querySelectorAll(".reveal").forEach(item => observer.observe(item));
}

// API 요청 → 로딩·성공·빈 목록·실패 → 프로젝트 영역
const owner = "gyungmini306-blip";
const cards = document.querySelector("#cards");
const projectStatus = document.querySelector("#project-status");
const retry = document.querySelector("#retry");
const projects = { status: "idle", repos: [], message: "" };

function makeCard({ name, description }) {
  const article = document.createElement("article");
  article.innerHTML = `<h3><a></a></h3><p></p>`;
  const link = article.querySelector("a");
  link.href = `https://github.com/${owner}/${encodeURIComponent(name)}`;
  link.textContent = name;
  article.querySelector("p").textContent = description || "GitHub에서 코드 보기";
  return article;
}

function showProjects() {
  const { status, repos, message } = projects;
  retry.hidden = status !== "error";
  cards.replaceChildren();
  if (status === "loading") projectStatus.textContent = "프로젝트를 불러오는 중…";
  if (status === "empty") projectStatus.textContent = "표시할 프로젝트가 없습니다.";
  if (status === "error") projectStatus.textContent = `프로젝트를 불러올 수 없습니다. ${message}`;
  if (status === "success") {
    projectStatus.textContent = `공개 저장소 ${repos.length}개`;
    cards.append(...repos.map(makeCard));
  }
}

async function loadProjects() {
  if (projects.status === "loading") return;
  projects.status = "loading";
  showProjects();
  try {
    const endpoint = `https://api.github.com/users/${owner}/repos?sort=updated&per_page=100`;
    let page = 1;
    let more = true;
    const repos = [];
    while (more) {
      const response = await fetch(`${endpoint}&page=${page}`, { signal: AbortSignal.timeout(15000) });
      if ([403, 429].includes(response.status)) throw new Error("GitHub 요청 제한에 도달했습니다. 잠시 후 다시 시도해 주세요.");
      if (!response.ok) throw new Error("잠시 후 다시 시도해 주세요.");
      repos.push(...await response.json());
      more = (response.headers.get("Link") || "").includes('rel="next"');
      page += 1;
    }
    projects.repos = repos;
    projects.status = repos.length ? "success" : "empty";
  } catch (error) {
    projects.status = "error";
    projects.message = error.name === "TypeError" ? "네트워크 연결을 확인해 주세요." :
      error.name === "TimeoutError" ? "응답 시간이 초과되었습니다." : error.message;
  }
  showProjects();
}
retry.addEventListener("click", loadProjects);
loadProjects();

// 입력·제출 → 필드별 오류 상태 → 안내 문구
const form = document.querySelector("form");
const fields = [...form.querySelectorAll("input, textarea")];
const formStatus = document.querySelector("#form-status");
const errors = {};
function checkField(field) {
  let message = "";
  if (!field.value.trim()) message = "필수 입력 항목입니다.";
  else if (field.type === "email" && (field.validity.typeMismatch || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value.trim()))) {
    message = "이메일 형식을 확인해 주세요. 예) name@example.com";
  }
  errors[field.id] = message;
  field.setAttribute("aria-invalid", String(Boolean(message)));
  document.querySelector(`#${field.id}-error`).textContent = message;
}
fields.forEach(field => field.addEventListener("input", () => {
  formStatus.textContent = "";
  checkField(field);
}));
form.addEventListener("submit", event => {
  event.preventDefault();
  fields.forEach(checkField);
  const firstError = fields.find(field => errors[field.id]);
  if (firstError) {
    formStatus.textContent = "";
    firstError.focus();
  } else {
    formStatus.textContent = "입력한 이름, 이메일, 메시지를 확인했습니다.";
  }
});
