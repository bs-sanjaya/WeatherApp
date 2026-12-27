const apiKey = "dc756eb9a821f68208281e147e950627";
const apiUrl = "https://api.openweathermap.org/data/2.5/weather?units=metric&q=";

const searchBox = document.querySelector(".search-row input");
const searchBtn = document.querySelector(".search-row button");
const locationBtn = document.querySelector(".c-location-btn");
const weatherIcon = document.querySelector(".weather-icon");
const hero = document.querySelector(".hero");

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });

// Current date and time
function getCurrentFormattedDateTime() {
    const now = new Date();
    const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    const dayName = weekdays[now.getDay()];
    const dayDate = String(now.getDate()).padStart(2, "0");
    const monthName = months[now.getMonth()];
    const year = now.getFullYear();

    const minutes = String(now.getMinutes()).padStart(2, "0");
    const ampm = now.getHours() >= 12 ? "PM" : "AM";
    const hours = String(now.getHours() % 12 || 12).padStart(2, "0");

    return `${dayName}, ${dayDate} ${monthName} ${year}  |  ${hours}:${minutes} ${ampm}`;
}

// Auto correct city names
const aliases = {
    kaluthara: "Kalutara",
    kaluthra: "Kalutara",
    negambo: "Negombo",
    nuwaraeliya: "Nuwara Eliya"
};

function normalizeCity(name) {
    const clean = name.trim();
    return aliases[clean.toLowerCase()] || clean;
}

// Change hero background
function setBackground(image) {
    hero.style.backgroundImage =
        `linear-gradient(rgba(0,0,0,.5), rgba(0,0,0,.5)), url("images/${image}")`;
}

// Check city weather
async function fetchWeather(city) {
    const response = await fetch(apiUrl + encodeURIComponent(city) + `&appid=${apiKey}`);
    if (!response.ok) return null;
    return await response.json();
}

function showWeather(data) {
    document.querySelector(".placeholder").style.display = "none";
    document.querySelector(".weather").style.display = "block";

    document.querySelector(".city").innerHTML = data.name;
    document.querySelector(".country").innerHTML = regionNames.of(data.sys.country);
    document.querySelector(".date").innerHTML = getCurrentFormattedDateTime();
    document.querySelector(".deg").innerHTML = Math.round(data.main.temp) + "°C";
    document.querySelector("#humidity").innerHTML = data.main.humidity + "%";
    document.querySelector("#wind").innerHTML = Math.round(data.wind.speed * 3.6) + " km/h";
    document.querySelector("#realfeel").innerHTML = Math.round(data.main.feels_like) + "°C";
    document.querySelector(".desc").innerHTML = data.weather[0].main;

    // [icon, background]
    const images = {
        Clouds: ["clouds.png", "Clouds.jpeg"],
        Clear: ["clear.png", "Clear.jpg"],
        Rain: ["rain.png", "Rain.jpg"],
        Drizzle: ["drizzle.png", "Rain2.jpg"],
        Mist: ["mist.png", "Mist.jpg"],
        Snow: ["snow.png", "Snow.jpg"]
    };

    const match = images[data.weather[0].main];

    if (match) {
        weatherIcon.src = "images/" + match[0];
        setBackground(match[1]);
    }

    loadForecast(data.name, data.sys.country);
}

// 5 day forecast
async function loadForecast(city, country) {
    const box = document.querySelector(".forecast");
    box.innerHTML = "";

    const response = await fetch(
        `https://api.openweathermap.org/data/2.5/forecast?units=metric&q=${encodeURIComponent(city)},${country}&appid=${apiKey}`
    );
    if (!response.ok) return;
    const forecast = await response.json();

    // The API gives data every 3 hours, so group it by the city's local day
    const localDate = seconds => new Date((seconds + forecast.city.timezone) * 1000).toISOString().slice(0, 10);
    const today = localDate(Date.now() / 1000);
    const days = {};

    forecast.list.forEach(item => {
        const date = localDate(item.dt);
        if (date === today) return;
        (days[date] ||= []).push(item);
    });

    const icons = { Clouds: "clouds", Clear: "clear", Rain: "rain", Drizzle: "drizzle", Mist: "mist", Snow: "snow", Thunderstorm: "rain" };

    box.innerHTML = Object.entries(days).slice(0, 5).map(([date, items]) => {
        const d = new Date(date);
        const format = options => d.toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });
        const max = Math.round(Math.max(...items.map(i => i.main.temp_max)));
        const min = Math.round(Math.min(...items.map(i => i.main.temp_min)));
        const weather = items[Math.floor(items.length / 2)].weather[0];

        return `<div class="day-card">
            <div class="day">${format({ weekday: "short" })}</div>
            <div class="date">${format({ day: "numeric", month: "short" })}</div>
            <div class="icon"><img src="images/${icons[weather.main] || "mist"}.png" width="70"></div>
            <div class="range">${max}° <span class="low">/ ${min}°</span></div>
            <div class="cond">${weather.description}</div>
        </div>`;
    }).join("");
}

async function checkWeather(city) {
    city = normalizeCity(city);
    if (!city) return;

    let data = await fetchWeather(city);

    if (!data) {
        const variant = city.replace(/([kgtdbp])h/gi, "$1");
        if (variant !== city) data = await fetchWeather(variant);
    }

    if (!data) {
        alert(`Couldn't find "${city}". Check the spelling and try again.`);
        return;
    }

    showWeather(data);
}

searchBtn.addEventListener("click", () => {
    checkWeather(searchBox.value);
});

searchBox.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
        checkWeather(searchBox.value);
    }
});

// Current location button
locationBtn.addEventListener("click", () => {
    if (!navigator.geolocation) {
        alert("Geolocation is not supported by your browser.");
        return;
    }

    searchBox.value = "Locating...";

    navigator.geolocation.getCurrentPosition(
        async (pos) => {
            const { latitude, longitude } = pos.coords;
            const res = await fetch(
                `https://api.openweathermap.org/data/2.5/weather?units=metric&lat=${latitude}&lon=${longitude}&appid=${apiKey}`
            );
            if (!res.ok) {
                searchBox.value = "";
                alert("Couldn't get weather for your location.");
                return;
            }
            const data = await res.json();
            searchBox.value = data.name;
            showWeather(data);
        },
        () => {
            searchBox.value = "";
            alert("Location access denied. Please allow it or search manually.");
        },
        { enableHighAccuracy: true, timeout: 10000 }
    );
});