
const studentClient = window.supabase.createClient(
  ALIGN_CONFIG.SUPABASE_URL,
  ALIGN_CONFIG.SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: "align-student-auth-v1"
    }
  }
);

const teacherClient = window.supabase.createClient(
  ALIGN_CONFIG.SUPABASE_URL,
  ALIGN_CONFIG.SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: "align-teacher-auth-v1"
    }
  }
);

const $ = (id) => document.getElementById(id);

function status(id, message, type = "") {
  const el = $(id);
  el.textContent = message;
  el.className = "status" + (type ? " " + type : "");
  el.classList.remove("hidden");
}

async function getExistingStudentProfile() {
  const { data: { session }, error } =
    await studentClient.auth.getSession();

  if (error) throw error;
  if (!session) return null;

  const { data, error: profileError } = await studentClient
    .from("student_profiles")
    .select("user_id, display_name, class_name")
    .eq("user_id", session.user.id)
    .maybeSingle();

  if (profileError) throw profileError;
  return data || null;
}

async function refreshStudentEntryLabel() {
  try {
    const profile = await getExistingStudentProfile();

    $("studentRoleTitle").textContent = profile
      ? "Lanjutkan sebagai Siswa"
      : "Masuk sebagai Siswa";

    $("studentRoleDescription").textContent = profile
      ? `Buka kembali akun ${profile.display_name} · ${profile.class_name} pada perangkat ini.`
      : "Masuk dengan email atau daftar menggunakan kode akses.";
  } catch (error) {
    console.warn("Sesi siswa belum dapat diperiksa:", error.message);
    $("studentRoleTitle").textContent = "Masuk sebagai Siswa";
    $("studentRoleDescription").textContent =
      "Gunakan akun siswa yang sudah terdaftar atau kode akses dari Guru BK.";
  }
}

// MASUK SEBAGAI SISWA
$("chooseStudent").onclick = async () => {
  const button = $("chooseStudent");
  button.disabled = true;

  try {
    const profile = await getExistingStudentProfile();

    if (profile) {
      location.href = "siswa.html";
      return;
    }

    $("studentLogin").classList.remove("hidden");
    $("chooseRole").classList.add("hidden");

  } catch (error) {
    status(
      "globalStatus",
      "Akun siswa belum dapat diperiksa. Periksa koneksi internet lalu coba lagi.",
      "err"
    );
  } finally {
    button.disabled = false;
  }
};

// MASUK SEBAGAI GURU BK
$("chooseTeacher").onclick = () => {
  $("teacherLogin").classList.remove("hidden");
  $("chooseRole").classList.add("hidden");
};

$("backStudent").onclick = () => {
  $("studentLogin").classList.add("hidden");
  $("chooseRole").classList.remove("hidden");
};

$("backTeacher").onclick = () => {
  $("teacherLogin").classList.add("hidden");
  $("chooseRole").classList.remove("hidden");
};

// FORMAT KODE AKSES
$("studentCode").addEventListener("input", (event) => {
  event.target.value = event.target.value.toUpperCase().replace(/\s/g, "");
});

// LOGIN SISWA MENGGUNAKAN EMAIL DAN PASSWORD
$("studentEmailForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const button = $("studentEmailSubmit");
  button.disabled = true;
  button.textContent = "Memeriksa akun...";

  try {
    const { data, error } = await studentClient.auth.signInWithPassword({
      email: $("studentEmail").value.trim(),
      password: $("studentPassword").value
    });

    if (error) throw error;

    const { data: profile, error: profileError } = await studentClient
      .from("student_profiles")
      .select("user_id")
      .eq("user_id", data.user.id)
      .maybeSingle();

    if (profileError) throw profileError;

    if (!profile) {
      await studentClient.auth.signOut();
      throw new Error(
        "Akun ini belum terdaftar sebagai siswa ALIGN. Periksa akun yang digunakan."
      );
    }

    location.href = "siswa.html";

  } catch (error) {
    status(
      "studentEmailStatus",
      error.message || "Login siswa gagal. Periksa email dan password.",
      "err"
    );
  } finally {
    button.disabled = false;
    button.textContent = "Masuk sebagai Siswa";
  }
});

// PENDAFTARAN SISWA BARU DENGAN KODE AKSES
$("studentForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const button = $("studentSubmit");
  button.disabled = true;
  button.textContent = "Memeriksa akun...";

  try {
    const existingProfile = await getExistingStudentProfile();

    if (existingProfile) {
      location.href = "siswa.html";
      return;
    }

    let { data: { session }, error: sessionError } =
      await studentClient.auth.getSession();

    if (sessionError) throw sessionError;

    if (session && !session.user?.is_anonymous) {
      await studentClient.auth.signOut();
      session = null;
    }

    if (!session) {
      const { error } = await studentClient.auth.signInAnonymously();
      if (error) throw error;
    }

    button.textContent = "Memeriksa kode akses...";

    const { data, error: invokeError } =
      await studentClient.functions.invoke("align-access", {
        body: {
          action: "redeem_code",
          display_name: $("studentName").value.trim(),
          code: $("studentCode").value.trim()
        }
      });

    if (invokeError) {
      let message = invokeError.message;

      try {
        message =
          (await invokeError.context.json()).message || message;
      } catch (_) {}

      throw new Error(message);
    }

    if (!data?.ok) {
      throw new Error(data?.message || "Pendaftaran belum berhasil.");
    }

    location.href = "siswa.html";

  } catch (error) {
    status(
      "studentStatus",
      error.message || "Pendaftaran gagal. Periksa koneksi dan kode akses.",
      "err"
    );
  } finally {
    button.disabled = false;
    button.textContent = "Daftar dengan Kode Akses";
  }
});

// LOGIN GURU BK
$("teacherForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const button = $("teacherSubmit");
  button.disabled = true;
  button.textContent = "Memeriksa akun...";

  try {
    const { error } = await teacherClient.auth.signInWithPassword({
      email: $("teacherEmail").value.trim(),
      password: $("teacherPassword").value
    });

    if (error) throw error;

    location.href = "guru.html";

  } catch (error) {
    status("teacherStatus", error.message || "Login gagal.", "err");
  } finally {
    button.disabled = false;
    button.textContent = "Masuk";
  }
});

refreshStudentEntryLabel();
