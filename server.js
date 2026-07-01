require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");

const app = express();

const PORT = process.env.PORT || 3000;

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceRoleKey) {
  console.error("Supabaseの環境変数が設定されていません。");
  console.error("SUPABASE_URL と SUPABASE_SERVICE_ROLE_KEY を確認してください。");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false
  }
});

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const communityCenters = [
  "中央公民館",
  "安原公民館",
  "第三地区公民館",
  "城東公民館",
  "大手公民館"
];

// 全予約を取得
app.get("/api/reservations", async (req, res) => {
  const { data, error } = await supabase
    .from("reservations")
    .select("*")
    .order("date", { ascending: true })
    .order("time_slot", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    return res.status(500).json({
      message: "予約情報の取得に失敗しました。",
      error: error.message
    });
  }

  const reservations = data.map((r) => ({
    id: r.id,
    date: r.date,
    timeSlot: r.time_slot,
    center: r.center,
    name: r.name,
    bandName: r.band_name,
    createdAt: r.created_at
  }));

  res.json(reservations);
});

// 公民館一覧を取得
app.get("/api/community-centers", (req, res) => {
  res.json(communityCenters);
});

// 指定日の空いている公民館を取得
app.get("/api/available-centers", async (req, res) => {
  const { date } = req.query;

  if (!date) {
    return res.status(400).json({
      message: "日付が指定されていません。"
    });
  }

  const availableCenters = [];

  for (const center of communityCenters) {
    const { count, error } = await supabase
      .from("reservations")
      .select("*", { count: "exact", head: true })
      .eq("date", date)
      .eq("center", center);

    if (error) {
      return res.status(500).json({
        message: "空き状況の取得に失敗しました。",
        error: error.message
      });
    }

    // その日の予約数が3件以下なら予約可能
    // 4件以上なら予約不可
    if ((count || 0) <= 3) {
      availableCenters.push(center);
    }
  }

  res.json(availableCenters);
});

// 予約登録
app.post("/api/reservations", async (req, res) => {
  const { date, timeSlot, center, name, bandName } = req.body;

  if (!date || !timeSlot || !center || !name || !bandName) {
    return res.status(400).json({
      message: "日付、時間帯、公民館、氏名、バンド名をすべて入力してください。"
    });
  }

  if (!communityCenters.includes(center)) {
    return res.status(400).json({
      message: "存在しない公民館が選択されています。"
    });
  }

  // 公民館ごとの1日予約数チェック
  const { count: centerDailyCount, error: centerCountError } = await supabase
    .from("reservations")
    .select("*", { count: "exact", head: true })
    .eq("date", date)
    .eq("center", center);

  if (centerCountError) {
    return res.status(500).json({
      message: "公民館の予約数確認に失敗しました。",
      error: centerCountError.message
    });
  }

  // すでに4件以上なら予約不可
  if ((centerDailyCount || 0) >= 4) {
    return res.status(400).json({
      message: `${center}は${date}にすでに4件予約されています。これ以上予約できません。`
    });
  }

  // バンドごとの予約上限チェック
  const { count: bandReservationCount, error: bandCountError } = await supabase
    .from("reservations")
    .select("*", { count: "exact", head: true })
    .eq("band_name", bandName);

  if (bandCountError) {
    return res.status(500).json({
      message: "バンドの予約数確認に失敗しました。",
      error: bandCountError.message
    });
  }

  if ((bandReservationCount || 0) >= 3) {
    return res.status(400).json({
      message: `${bandName}はすでに3件予約しています。これ以上予約できません。`
    });
  }

  const { data, error } = await supabase
    .from("reservations")
    .insert([
      {
        date,
        time_slot: timeSlot,
        center,
        name,
        band_name: bandName
      }
    ])
    .select()
    .single();

  if (error) {
    return res.status(500).json({
      message: "予約登録に失敗しました。",
      error: error.message
    });
  }

  res.json({
    message: "予約が完了しました。",
    reservation: {
      id: data.id,
      date: data.date,
      timeSlot: data.time_slot,
      center: data.center,
      name: data.name,
      bandName: data.band_name,
      createdAt: data.created_at
    }
  });
});

// 予約削除
app.delete("/api/reservations/:id", async (req, res) => {
  const id = Number(req.params.id);

  const { error } = await supabase
    .from("reservations")
    .delete()
    .eq("id", id);

  if (error) {
    return res.status(500).json({
      message: "予約削除に失敗しました。",
      error: error.message
    });
  }

  res.json({
    message: "予約を削除しました。"
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});