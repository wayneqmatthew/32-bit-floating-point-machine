const tabButtons = document.querySelectorAll(".tab[data-target]");

function showTab(targetId) {
    tabButtons.forEach((tab) => {
        const isActive = tab.dataset.target === targetId;

        tab.classList.toggle("active", isActive);   

        const section = document.getElementById(tab.dataset.target);
        section.classList.toggle("is-hidden", !isActive);   
    });
}

tabButtons.forEach((tab) => {
    tab.addEventListener("click", () => showTab(tab.dataset.target));
});

showTab("conversion-section");   