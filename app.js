const studentClient = window.supabase.createClient(
  ALIGN_CONFIG.SUPABASE_URL,
  ALIGN_CONFIG.SUPABASE_PUBLISHABLE_KEY,
  { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "align-student-auth-v1" } }
);
const teacherClient = window.supabase.createClient(
  ALIGN_CONFIG.SUPABASE_URL,
  ALIGN_CONFIG.SUPABASE_PUBLISHABLE_KEY,
  { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "align-teacher-auth-v1" } }
);
const $ = (id) => document.getElementById(id);

function status(id, message, type = "") {
  const el = $(id);
  el.textContent = message;
  el.className = "status" + (type ? " " + type : "");
  el.classList.remove("hidden");
}

async function getExistingStudentProfile() {
  const { data: { session }, error: sessionError } = await studentClient.auth.getSession();
  if (sessionError) throw sessionError;
  if (!session || !session.user?.is_anonymous) return null;

  const { data, error } = await studentClient
    .from("student_profiles")
    .select("user_id, display_name, class_name")
    .eq("user_id", session.user.id)
    .maybeSingle();

  if (error) throw error;
  return data || null;
}

async function refreshStudentEntryLabel() {
  const title = $("studentRoleTitle");
  const description = $("studentRoleDescription");
  try {
    const profile = await getExistingStudentProfile();
    if (profile) {
      title.textContent = "Lanjutkan sebagai Siswa";
      description.textContent = `Buka kembali akun ${profile.display_name} · ${profile.class_name} pada perangkat ini.`;
    } else {
      title.textContent = "Masuk sebagai Siswa";
      description.textContent = "Siswa baru: gunakan nama dan kode akses dari Guru BK.";
    }
  } catch (error) {
    console.warn("Sesi siswa belum dapat diperiksa:", error.message);
    title.textContent = "Masuk sebagai Siswa";
    description.textContent = "Gunakan akun siswa yang sudah terdaftar atau kode akses dari Guru BK.";
  }
}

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
    status("globalStatus", "Akun siswa belum dapat diperiksa. Periksa koneksi internet lalu coba lagi.", "err");
  } finally {
    button.disabled = false;
  }
};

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

$("studentCode").addEventListener("input", (event) => {
  event.target.value = event.target.value.toUpperCase().replace(/\s/g, "");
});

$("studentForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = $("studentSubmit");
  button.disabled = true;
  button.textContent = "Memeriksa akun...";

  try {
    // Hindari pendaftaran ulang jika siswa sudah memiliki sesi dan profil di perangkat ini.
    const existingProfile = await getExistingStudentProfile();
    if (existingProfile) {
      location.href = "siswa.html";
      return;
    }

    let { data: { session }, error: sessionError } = await studentClient.auth.getSession();
    if (sessionError) throw sessionError;

    if (session && !session.user?.is_anonymous) {
      await studentClient.auth.signOut();
      session = null;
    }

    if (!session) {
      const { error: signInError } = await studentClient.auth.signInAnonymously();
      if (signInError) throw signInError;
    }

    button.textContent = "Memeriksa kode akses...";
    const { data, error: invokeError } = await studentClient.functions.invoke("align-access", {
      body: {
        action: "redeem_code",
        display_name: $("studentName").value.trim(),
        code: $("studentCode").value.trim()
      }
    });

    if (invokeError) {
      let message = invokeError.message;
      try {
        message = (await invokeError.context.json()).message || message;
      } catch (_) {}
      throw new Error(message);
    }
    if (!data?.ok) throw new Error(data?.message || "Pendaftaran belum berhasil.");
    location.href = "siswa.html";
  } catch (error) {
    status("studentStatus", error.message || "Pendaftaran gagal. Periksa koneksi dan kode akses.", "err");
  } finally {
    button.disabled = false;
    button.textContent = "Daftar dengan Kode Akses";
  }
});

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
