// ✅ LOGIN PROTECTION (ADD AT TOP)
const currentUser = localStorage.getItem("currentUser");

if (!currentUser) {
    window.location.href = "login.html";
}

let heatLayer;

document.addEventListener("DOMContentLoaded", function () {

    // ✅ PROFILE USER DISPLAY
    const user = localStorage.getItem("currentUser");
    if(user){
        const nameEl = document.getElementById("displayUser");
        const iconEl = document.querySelector(".profile-icon");

        if(nameEl) nameEl.innerText = user;
        if(iconEl) iconEl.innerText = user.charAt(0).toUpperCase();
    }

    let map = L.map('map').setView([13.0827, 80.2707], 10);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);

    let marker = L.marker([13.0827, 80.2707]).addTo(map);

    const apiKey = "f1ab7aeb5bcd2dd9d4cc19b7e1a6ea80";

    let chart, waveChart, swellChart, tideChart;

    async function getWeather(city) {

        const res = await fetch(`https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${apiKey}&units=metric`);
        const data = await res.json();

        if (!data || data.cod != 200) return;

        // ✅ SAVE SEARCH HISTORY
        let history = JSON.parse(localStorage.getItem("history")) || [];

        const newEntry = {
            city: city,
            date: new Date().toLocaleString(),
            temp: data.main.temp,
            humidity: data.main.humidity,
            wind: data.wind.speed
        };

        history.push(newEntry);
        localStorage.setItem("history", JSON.stringify(history));

        document.querySelector(".card:nth-child(1)").innerHTML = `🌡 ${data.main.temp}°C`;
        document.querySelector(".card:nth-child(2)").innerHTML = `💧 ${data.main.humidity}%`;
        document.querySelector(".card:nth-child(3)").innerHTML = `🌬 ${data.wind.speed}`;
        document.querySelector(".card:nth-child(4)").innerHTML = `🤒 ${data.main.feels_like}`;

        document.getElementById("weatherIcon").src =
            `https://openweathermap.org/img/wn/${data.weather[0].icon}@2x.png`;

        document.getElementById("conditionText").innerText =
            data.weather[0].main;

        const lat = data.coord.lat;
        const lon = data.coord.lon;

        map.setView([lat, lon], 10);
        marker.setLatLng([lat, lon]);

        getForecast(city, lat, lon);
    }

    function showGraphRisk(rain) {
        const maxRain = Math.max(...rain);

        let message = "LOW RISK";
        let color = "green";

        if (maxRain > 20) {
            message = "HIGH FLOOD RISK ⚠️";
            color = "red";
        } else if (maxRain > 10) {
            message = "MODERATE RISK ⚠️";
            color = "orange";
        }

        const el = document.getElementById("graphRisk");

        if (el) {
            el.innerText = message;
            el.style.color = color;
            el.style.fontWeight = "bold";
        }
    }

    async function getForecast(city, lat, lon) {

        const res = await fetch(`https://api.openweathermap.org/data/2.5/forecast?q=${city}&appid=${apiKey}&units=metric`);
        const data = await res.json();

        let labels = [], rains = [], wind = [], temp = [], humidity = [];
        let totalRain = 0;

        for (let i = 0; i < data.list.length; i += 8) {

            labels.push(new Date(data.list[i].dt_txt).toLocaleDateString());

            let rain = data.list[i].rain ? data.list[i].rain["3h"] || 0 : 0;

            rains.push(rain);
            wind.push(data.list[i].wind.speed);
            temp.push(data.list[i].main.temp);
            humidity.push(data.list[i].main.humidity);

            totalRain += rain;
        }

        showGraphRisk(rains);
        drawChart(labels, rains, wind, temp, humidity);
        displayFloodRisk(totalRain);
        generateSeaFromWeather(wind, rains, labels);
        generateFloodHeatmap(lat, lon, rains, wind);
        displayHourly(data);
    }

    function displayFloodRisk(rain) {
        let risk = rain > 20 ? "HIGH" :
                   rain > 10 ? "MODERATE" : "LOW";

        const el = document.getElementById("floodStatus");

        el.innerText = risk;
        el.style.color = risk === "HIGH" ? "red" :
                         risk === "MODERATE" ? "orange" : "green";
    }

    function generateSeaFromWeather(wind, rain, labels) {

        let wave = [], swell = [], tide = [];

        for (let i = 0; i < wind.length; i++) {
            wave.push((wind[i] * 0.8).toFixed(2));
            swell.push((wind[i] * 0.6).toFixed(2));
            tide.push((2 + Math.sin(i)).toFixed(2));
        }

        drawSeaCharts(labels, wave, swell, tide);
    }

    function drawChart(labels, rain, wind, temp, humidity) {

        if (chart) chart.destroy();

        chart = new Chart(document.getElementById("rainChart"), {
            type: "line",
            data: {
                labels,
                datasets: [
    {
        label: "Rain (mm)",
        data: rain,
        borderColor: "blue",
        backgroundColor: "blue",
        fill: false,
        tension: 0.4
    },
    {
        label: "Wind (m/s)",
        data: wind,
        borderColor: "green",
        backgroundColor: "green",
        fill: false,
        tension: 0.4
    },
    {
        label: "Temp (°C)",
        data: temp,
        borderColor: "orange",
        backgroundColor: "orange",
        fill: false,
        tension: 0.4
    },
    {
        label: "Humidity (%)",
        data: humidity,
        borderColor: "purple",
        backgroundColor: "purple",
        fill: false,
        tension: 0.4
    },
                    {
                        label: "Flood Risk Threshold",
                        data: new Array(labels.length).fill(15),
                        borderColor: "red",
                        borderDash: [5, 5],
                        pointRadius: 0,
                        tension: 0
                    }
                ]
            },
            options: {
                maintainAspectRatio: false
            }
        });
    }

    function createChart(id, label, data, labels, ref) {
        const ctx = document.getElementById(id).getContext("2d");

        if (ref) ref.destroy();

        return new Chart(ctx, {
            type: "line",
            data: {
                labels: labels,
                datasets: [{
                    label: label,
                    data: data
                }]
            },
            options: {
                maintainAspectRatio: false
            }
        });
    }

    function drawSeaCharts(labels, wave, swell, tide) {
        waveChart = createChart("waveChart", "Wave Height (ft)", wave, labels, waveChart);
        swellChart = createChart("swellChart", "Swell (ft)", swell, labels, swellChart);
        tideChart = createChart("tideChart", "Tide (MLLW ft)", tide, labels, tideChart);
    }

    function generateFloodHeatmap(lat, lon, rain, wind) {

        let points = [];

        for (let i = 0; i < 30; i++) {

            let latOffset = (Math.random() - 0.5) * 0.1;
            let lonOffset = (Math.random() - 0.5) * 0.1;

            let intensity = (rain[i % rain.length] * 0.7 +
                             wind[i % wind.length] * 0.3) / 20;

            intensity = Math.min(1, intensity);

            points.push([lat + latOffset, lon + lonOffset, intensity]);
        }

        if (heatLayer) map.removeLayer(heatLayer);

        heatLayer = L.heatLayer(points, {
            radius: 25,
            blur: 20
        }).addTo(map);
    }

    function displayHourly(data) {

        const container = document.getElementById("hourlyContainer");
        container.innerHTML = "";

        for (let i = 0; i < 8; i++) {

            const item = data.list[i];

            const time = new Date(item.dt_txt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit'
            });

            const card = document.createElement("div");

            card.innerHTML = `
                <p>${time}</p>
                <img src="https://openweathermap.org/img/wn/${item.weather[0].icon}.png">
                <p>${item.main.temp}°C</p>
            `;

            container.appendChild(card);
        }
    }

// 🔍 SEARCH BUTTON
document.getElementById("searchBtn").onclick =
    () => getWeather(document.getElementById("searchBox").value);


// ✅ LOCATION BUTTON (UPDATED)
document.getElementById("locationBtn").onclick = function () {

    if (!navigator.geolocation) {
        alert("Geolocation not supported");
        return;
    }

    navigator.geolocation.getCurrentPosition(async function(position) {

        const lat = position.coords.latitude;
        const lon = position.coords.longitude;

        const res = await fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`);
        const data = await res.json();

        if (data && data.name) {

            // ✅ NEW: show location text
            document.getElementById("locationText").innerText =
                "📍 Your Location: " + data.name;

            getWeather(data.name);
        }

    }, function() {
        alert("Location permission denied");
    });
};


// ✅ DEFAULT CITY TEXT (NEW)
const selectedCity = localStorage.getItem("selectedCity");

if (selectedCity) {
    document.getElementById("locationText").innerText =
        "📍 Selected: " + selectedCity;

    getWeather(selectedCity);
    localStorage.removeItem("selectedCity");
} else {
    document.getElementById("locationText").innerText =
        "📍 Default: Chennai";

    getWeather("Chennai");
}


});
// ✅ PROFILE MENU TOGGLE
function toggleMenu() {
    const menu = document.getElementById("dropdownMenu");

    if (!menu) return;

    if (menu.style.display === "block") {
        menu.style.display = "none";
    } else {
        menu.style.display = "block";
    }
}

// ✅ CLOSE MENU WHEN CLICK OUTSIDE
document.addEventListener("click", function(event) {
    const menu = document.getElementById("dropdownMenu");
    const profile = document.querySelector(".profile-container");

    if (profile && !profile.contains(event.target)) {
        menu.style.display = "none";
    }
});
// ✅ SHOW ALERT BOX
function showAlerts() {

    const history = JSON.parse(localStorage.getItem("history")) || [];

    if (history.length === 0) {
        document.getElementById("alertContent").innerText =
            "No alerts yet. Please search a city first.";
    } else {

        const last = history[history.length - 1];

        let status = "🟢 SAFE";
        let color = "green";

        if (last.temp > 35 || last.wind > 10) {
            status = "🟡 MODERATE WEATHER";
            color = "orange";
        }

        if (last.temp > 38 || last.wind > 15) {
            status = "🔴 SEVERE WEATHER";
            color = "red";
        }

        document.getElementById("alertContent").innerHTML = `
            <b>City:</b> ${last.city} <br>
            🌡 Temp: ${last.temp}°C <br>
            💧 Humidity: ${last.humidity}% <br>
            🌬 Wind: ${last.wind} m/s <br><br>
            <b style="color:${color}">${status}</b>
        `;
    }

    document.getElementById("alertBox").style.display = "block";
}

// ✅ CLOSE ALERT
function closeAlert() {
    document.getElementById("alertBox").style.display = "none";
}