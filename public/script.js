const dateInput = document.getElementById("date");
const timeSlotInput = document.getElementById("timeSlot");
const centerInput = document.getElementById("center");
const nameInput = document.getElementById("name");
const bandNameInput = document.getElementById("bandName");

const searchCentersBtn = document.getElementById("searchCentersBtn");
const reserveBtn = document.getElementById("reserveBtn");
const showAllBtn = document.getElementById("showAllBtn");

const availableCentersArea = document.getElementById("availableCentersArea");
const message = document.getElementById("message");

const filterDateInput = document.getElementById("filterDate");
const reservationList = document.getElementById("reservationList");

function showMessage(text, type) {
  message.textContent = text;
  message.className = type;
}

async function loadAvailableCenters() {
  const date = dateInput.value;
  const timeSlot = timeSlotInput.value;

  if (!date) {
    showMessage("日付を選択してください。", "error");
    return;
  }

  if (!timeSlot) {
    showMessage("時間帯を選択してください。", "error");
    return;
  }

  try {
    const res = await fetch(`/api/available-centers?date=${date}`);
    const centers = await res.json();

    centerInput.innerHTML = "";

    if (centers.length === 0) {
      availableCentersArea.classList.add("hidden");
      showMessage("この日に空いている公民館はありません。", "error");
      return;
    }

    centers.forEach((center) => {
      const option = document.createElement("option");
      option.value = center;
      option.textContent = center;
      centerInput.appendChild(option);
    });

    availableCentersArea.classList.remove("hidden");
    showMessage("空いている公民館を表示しました。", "success");
  } catch (error) {
    console.error(error);
    showMessage("公民館の取得に失敗しました。", "error");
  }
}

async function createReservation() {
  const date = dateInput.value;
  const timeSlot = timeSlotInput.value;
  const center = centerInput.value;
  const name = nameInput.value.trim();
  const bandName = bandNameInput.value.trim();

  if (!date || !timeSlot || !center || !name || !bandName) {
    showMessage("すべての項目を入力してください。", "error");
    return;
  }

  const reservationData = {
    date,
    timeSlot,
    center,
    name,
    bandName
  };

  try {
    const res = await fetch("/api/reservations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(reservationData)
    });

    const result = await res.json();

    if (!res.ok) {
      showMessage(result.message, "error");
      return;
    }

    showMessage(result.message, "success");

    nameInput.value = "";
    bandNameInput.value = "";

    await loadReservations();
    await loadAvailableCenters();
  } catch (error) {
    console.error(error);
    showMessage("予約に失敗しました。", "error");
  }
}

async function loadReservations() {
  try {
    const res = await fetch("/api/reservations");
    const reservations = await res.json();

    const filterDate = filterDateInput.value;

    let filteredReservations = reservations;

    if (filterDate) {
      filteredReservations = reservations.filter((r) => r.date === filterDate);
    }

    filteredReservations.sort((a, b) => {
      if (a.date !== b.date) {
        return a.date.localeCompare(b.date);
      }

      const order = {
        "午前": 1,
        "午後": 2,
        "夜": 3
      };

      return order[a.timeSlot] - order[b.timeSlot];
    });

    reservationList.innerHTML = "";

    if (filteredReservations.length === 0) {
      reservationList.innerHTML = "<p>予約はありません。</p>";
      return;
    }

    filteredReservations.forEach((r) => {
      const div = document.createElement("div");
      div.className = "reservation-item";

      div.innerHTML = `
        <p><strong>日付：</strong>${r.date}</p>
        <p><strong>時間帯：</strong>${r.timeSlot}</p>
        <p><strong>公民館：</strong>${r.center}</p>
        <p><strong>氏名：</strong>${r.name}</p>
        <p><strong>バンド名：</strong>${r.bandName}</p>
        <button class="delete-btn" onclick="deleteReservation(${r.id})">削除</button>
      `;

      reservationList.appendChild(div);
    });
  } catch (error) {
    console.error(error);
    reservationList.innerHTML = "<p>予約情報の取得に失敗しました。</p>";
  }
}

async function deleteReservation(id) {
  if (!confirm("この予約を削除しますか？")) {
    return;
  }

  try {
    const res = await fetch(`/api/reservations/${id}`, {
      method: "DELETE"
    });

    const result = await res.json();

    if (!res.ok) {
      alert(result.message);
      return;
    }

    alert(result.message);
    await loadReservations();

    if (dateInput.value) {
      await loadAvailableCenters();
    }
  } catch (error) {
    console.error(error);
    alert("削除に失敗しました。");
  }
}

searchCentersBtn.addEventListener("click", loadAvailableCenters);
reserveBtn.addEventListener("click", createReservation);

showAllBtn.addEventListener("click", () => {
  filterDateInput.value = "";
  loadReservations();
});

filterDateInput.addEventListener("change", loadReservations);

loadReservations();