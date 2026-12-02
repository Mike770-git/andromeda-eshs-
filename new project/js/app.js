document.addEventListener("DOMContentLoaded", () => {
  const menuBtn = document.getElementById("publicMenu") || document.getElementById("menuBtn");
  const mobileMenu = document.getElementById("publicMobile") || document.getElementById("mobileMenu");
  if (menuBtn && mobileMenu) {
    menuBtn.type = "button";
    menuBtn.setAttribute("aria-expanded", mobileMenu.classList.contains("open") ? "true" : "false");
    menuBtn.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const open = !mobileMenu.classList.contains("open");
      mobileMenu.classList.toggle("open", open);
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
      menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
    mobileMenu.querySelectorAll("a").forEach(a => a.addEventListener("click", () => {
      mobileMenu.classList.remove("open");
      menuBtn.setAttribute("aria-expanded", "false");
      menuBtn.setAttribute("aria-label", "Open menu");
    }));
    document.addEventListener("click", (event) => {
      if (mobileMenu.classList.contains("open") && !mobileMenu.contains(event.target) && !menuBtn.contains(event.target)) {
        mobileMenu.classList.remove("open");
        menuBtn.setAttribute("aria-expanded", "false");
        menuBtn.setAttribute("aria-label", "Open menu");
      }
    });
  }
  const header = document.querySelector(".public-header, .site-header, header");
  const updateHeader = () => { if (header) header.classList.toggle("scrolled", window.scrollY > 16); };
  updateHeader(); window.addEventListener("scroll", updateHeader, {passive:true});
  const current = window.location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".public-links a, .public-mobile a, .nav-links a, #mobileMenu a").forEach(link => {
    const href = (link.getAttribute("href") || "").split("/").pop();
    if (href === current && !link.classList.contains("cta")) link.classList.add("current");
  });
  const items = document.querySelectorAll(".reveal,.fade-up,.fade-left,.fade-right");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add("show"); io.unobserve(e.target); }}), {threshold:.08});
    items.forEach(el => io.observe(el));
  } else items.forEach(el => el.classList.add("show"));
  let topBtn = document.getElementById("topBtn");
  if (!topBtn) { topBtn=document.createElement("button"); topBtn.id="topBtn"; topBtn.setAttribute("aria-label","Back to top"); topBtn.innerHTML="↑"; document.body.appendChild(topBtn); }
  topBtn.onclick=()=>window.scrollTo({top:0,behavior:"smooth"});
  const toggleTop=()=>topBtn.classList.toggle("show",window.scrollY>500); toggleTop(); window.addEventListener("scroll",toggleTop,{passive:true});
});