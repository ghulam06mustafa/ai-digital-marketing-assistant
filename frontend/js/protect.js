const loggedInUser = localStorage.getItem("user");

if (!loggedInUser) {
    window.location.href = "login.html";
}

document.addEventListener("DOMContentLoaded", function () {

    const logoutLinks =
        document.querySelectorAll(".logout-link");

    logoutLinks.forEach(function (link) {

        link.addEventListener("click", function (event) {

            event.preventDefault();

            localStorage.removeItem("user");

            window.location.href = "login.html";
        });

    });

});