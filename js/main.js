"use strict";

// 다크 모드
// 버튼을 누르면 theme 값이 바뀌고, showTheme()가 CSS에 새 테마를 알려 줍니다.
const themeButton = document.querySelector("#theme");
const themeKey = "km-intro-theme";
let theme = "light";

function showTheme() {
  document.documentElement.dataset.theme = theme;
  themeButton.setAttribute("aria-pressed", String(theme === "dark"));
}

function toggleTheme() {
  if (theme === "light") {
    theme = "dark";
  } else {
    theme = "light";
  }

  showTheme();

  try {
    localStorage.setItem(themeKey, theme);
  } catch {
    // 브라우저가 저장을 막아도 현재 화면의 테마는 바뀝니다.
  }
}

// 페이지를 열 때 이전에 저장한 테마를 복원합니다.
try {
  if (localStorage.getItem(themeKey) === "dark") {
    theme = "dark";
  }
} catch {
  // 저장된 값을 읽을 수 없으면 기본값인 light로 시작합니다.
}

showTheme();
themeButton.addEventListener("click", toggleTheme);


// 모바일 메뉴
const menuButton = document.querySelector("#menu");
const menuLinks = document.querySelector("#links");
const tabletScreen = window.matchMedia("(min-width: 768px)");

function updateMenuButton(isOpen) {
  menuButton.setAttribute("aria-expanded", String(isOpen));
  menuButton.setAttribute("aria-label", isOpen ? "메뉴 닫기" : "메뉴 열기");
}

function closeMenu() {
  menuLinks.classList.remove("active");
  updateMenuButton(false);
}

menuButton.addEventListener("click", () => {
  // toggle은 클래스를 추가하면 true, 제거하면 false를 반환합니다.
  const isOpen = menuLinks.classList.toggle("active");
  updateMenuButton(isOpen);
});

document.querySelectorAll("nav a").forEach(link => {
  link.addEventListener("click", closeMenu);
});

tabletScreen.addEventListener("change", closeMenu);

document.addEventListener("keydown", event => {
  if (event.key === "Escape" && menuLinks.classList.contains("active")) {
    closeMenu();
    menuButton.focus();
  }
});


// 스크롤 위치에 따라 상단 메뉴 배경과 맨 위로 버튼을 바꿉니다.
const header = document.querySelector("header");
const topButton = document.querySelector("#top");
const headerChangeAt = 60;
const showTopButtonAt = 300;

function showScrollControls() {
  const scrollPosition = window.scrollY;
  header.classList.toggle("scrolled", scrollPosition >= headerChangeAt);
  topButton.hidden = scrollPosition < showTopButtonAt;
}

window.addEventListener("scroll", showScrollControls, { passive: true });
showScrollControls();

topButton.addEventListener("click", () => {
  document.querySelector(".brand").focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
});


// 자기소개와 기술 카드가 화면에 들어오면 한 번씩 애니메이션을 실행합니다.
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("entered");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.2 });

  document.querySelectorAll(".reveal").forEach(item => {
    observer.observe(item);
  });
}


// GitHub 프로젝트
// loadProjects()가 데이터를 가져오고 showProjects()가 상태에 맞게 화면을 바꿉니다.
const owner = "gyungmini306-blip";
const cards = document.querySelector("#cards");
const projectStatus = document.querySelector("#project-status");
const retryButton = document.querySelector("#retry");

const projects = {
  status: "idle",
  repos: [],
  message: ""
};

// 저장소 하나를 받아 제목, 링크, 설명이 들어 있는 카드 하나를 만듭니다.
function makeCard({ name, description }) {
  const article = document.createElement("article");
  article.innerHTML = `
    <h3><a></a></h3>
    <p></p>
  `;

  // GitHub에서 받은 이름과 설명은 일반 텍스트로 표시합니다.
  const link = article.querySelector("a");
  link.href = `https://github.com/${owner}/${encodeURIComponent(name)}`;
  link.textContent = name;
  article.querySelector("p").textContent = description || "GitHub에서 코드 보기";

  return article;
}

function showProjects() {
  const { status, repos, message } = projects;
  cards.replaceChildren();
  retryButton.hidden = status !== "error";

  if (status === "loading") {
    projectStatus.textContent = "프로젝트를 불러오는 중…";
  } else if (status === "empty") {
    projectStatus.textContent = "표시할 프로젝트가 없습니다.";
  } else if (status === "error") {
    projectStatus.textContent = `프로젝트를 불러올 수 없습니다. ${message}`;
  } else if (status === "success") {
    projectStatus.textContent = `공개 저장소 ${repos.length}개`;
    const projectCards = repos.map(makeCard);
    cards.append(...projectCards);
  }
}

// GitHub가 다음 페이지를 안내하는 동안 저장소를 100개씩 이어서 가져옵니다.
async function fetchRepositories() {
  const endpoint = `https://api.github.com/users/${owner}/repos?sort=updated&per_page=100`;
  const repos = [];
  let page = 1;
  let hasNextPage = true;

  while (hasNextPage) {
    const response = await fetch(`${endpoint}&page=${page}`, {
      signal: AbortSignal.timeout(15000)
    });

    // fetch는 HTTP 오류에도 응답을 돌려주므로 상태 코드를 직접 확인합니다.
    if (response.status === 403 || response.status === 429) {
      throw new Error("GitHub 요청 제한에 도달했습니다. 잠시 후 다시 시도해 주세요.");
    }
    if (!response.ok) {
      throw new Error("잠시 후 다시 시도해 주세요.");
    }

    const pageRepos = await response.json();
    repos.push(...pageRepos);

    const links = response.headers.get("Link") || "";
    hasNextPage = links.includes('rel="next"');
    page += 1;
  }

  return repos;
}

async function loadProjects() {
  if (projects.status === "loading") {
    return;
  }

  projects.status = "loading";
  showProjects();

  try {
    projects.repos = await fetchRepositories();
    projects.status = projects.repos.length > 0 ? "success" : "empty";
  } catch (error) {
    projects.status = "error";

    if (error.name === "TypeError") {
      projects.message = "네트워크 연결을 확인해 주세요.";
    } else if (error.name === "TimeoutError") {
      projects.message = "응답 시간이 초과되었습니다.";
    } else {
      projects.message = error.message;
    }
  }

  showProjects();
}

retryButton.addEventListener("click", loadProjects);
loadProjects();


// 문의 폼
const form = document.querySelector("form");
const fields = Array.from(form.querySelectorAll("input, textarea"));
const formStatus = document.querySelector("#form-status");
const errors = {};
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function checkField(field) {
  const value = field.value.trim();
  let message = "";

  if (value === "") {
    message = "필수 입력 항목입니다.";
  } else if (field.type === "email") {
    if (field.validity.typeMismatch || !emailPattern.test(value)) {
      message = "이메일 형식을 확인해 주세요. 예) name@example.com";
    }
  }

  // 예를 들어 이메일 오류는 id가 email-error인 small 태그에 표시합니다.
  errors[field.id] = message;
  field.setAttribute("aria-invalid", String(message !== ""));
  document.querySelector(`#${field.id}-error`).textContent = message;
}

// 입력 중에는 수정하고 있는 항목만 검사합니다.
fields.forEach(field => {
  field.addEventListener("input", () => {
    formStatus.textContent = "";
    checkField(field);
  });
});

// 제출할 때는 세 항목을 모두 검사하고 첫 번째 오류로 커서를 옮깁니다.
form.addEventListener("submit", event => {
  event.preventDefault();
  fields.forEach(checkField);

  const firstError = fields.find(field => errors[field.id] !== "");
  if (firstError) {
    formStatus.textContent = "";
    firstError.focus();
    return;
  }

  formStatus.textContent = "입력한 이름, 이메일, 메시지를 확인했습니다.";
});
