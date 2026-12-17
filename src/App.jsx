import { useEffect, useState } from "react";
import { BookOpen, CalendarClock, CheckCircle2, GraduationCap, Languages, Layers3, Link2, Mic, PenLine, Table2, Upload } from "lucide-react";
import AppContent from "./components/AppContent";
import AppModals from "./components/AppModals";
import AppShell from "./components/AppShell";
import { useAppInstall } from "./hooks/useAppInstall";
import { useCardTest } from "./hooks/useCardTest";
import { useTableTest } from "./hooks/useTableTest";
import { useTranslationPractice } from "./hooks/useTranslationPractice";
import useExam from "./hooks/useExam";
import { useImport } from "./hooks/useImport";
import { useLibrary } from "./hooks/useLibrary";
import { useNotice } from "./hooks/useNotice";
import { usePracticeProgress } from "./hooks/usePracticeProgress";
import { useScheduleSpeaking } from "./hooks/useScheduleSpeaking";
import { useSharing } from "./hooks/useSharing";
import { useSpeaking } from "./hooks/useSpeaking";
import { useStudy } from "./hooks/useStudy";
import { useWriting } from "./hooks/useWriting";
import { readLocalData } from "./lib/appData";

const NAV_ITEMS = [
  { id: "home", label: "Tổng quan", icon: Layers3 },
  { id: "cards", label: "Thẻ từ vựng", icon: BookOpen },
  { id: "speaking", label: "Luyện nói", icon: Mic },
  { id: "table-test", label: "Kiểm tra dạng bảng", icon: Table2 },
  { id: "translation", label: "Dịch câu Đức ↔ Việt", icon: Languages },
  { id: "schedule-speaking", label: "Thống nhất lịch trình", icon: CalendarClock },
  { id: "writing", label: "Luyện viết SMS và Thư", icon: PenLine },
  { id: "test", label: "Làm bài Test", icon: GraduationCap },
  { id: "import", label: "Nhập hàng loạt", icon: Upload },
  { id: "shared-link", label: "Thêm bằng link chia sẻ", icon: Link2 },
];

const VIEW_KEY = "wortkarte.view.v1";

const EXTRA_VIEWS = new Set(["card-test", "translation"]);

function readView() {
  try {
    const value = window.localStorage.getItem(VIEW_KEY);
    return NAV_ITEMS.some((item) => item.id === value) || EXTRA_VIEWS.has(value) ? value : "home";
  } catch {
    return "home";
  }
}

export default function App() {
  const [initialData] = useState(readLocalData);
  const [view, setView] = useState(readView);
  const [mobileNav, setMobileNav] = useState(false);
  const [modal, setModal] = useState("");

  useEffect(() => {
    try {
      window.localStorage.setItem(VIEW_KEY, view);
    } catch {
      // Bỏ qua khi thiết bị chặn localStorage.
    }
  }, [view]);

  const { notice, setNotice, toast } = useNotice(initialData.error || "");
  const library = useLibrary({ initialData, toast, setNotice, setModal, setView });
  const study = useStudy({ library, toast, setModal, setView });
  const cardTest = useCardTest({ library, toast, setModal, setView });
  const tableTest = useTableTest({ library, toast, setModal, setView });
  const translation = useTranslationPractice({ library, toast, setView });
  const importFlow = useImport({ library, toast, setNotice, setModal, setView });
  const speaking = useSpeaking();
  const scheduleSpeaking = useScheduleSpeaking();
  const writing = useWriting();
  const examFlow = useExam(
    library.cards,
    {
      writingBoards: writing.allBoards,
      speakingBoards: speaking.allBoards,
      scheduleBoards: scheduleSpeaking.allBoards,
    },
    { toast }
  );
  const practice = usePracticeProgress();
  const sharing = useSharing({
    library,
    speaking,
    scheduleSpeaking,
    toast,
    setNotice,
    setModal,
    setView,
  });
  const install = useAppInstall({ toast, setModal });

  // Các hành động dùng chung giữa thanh điều hướng, nội dung và modal.
  const actions = {
    showCards: () => setView("cards"),
    showSpeaking: () => setView("speaking"),
    showWriting: () => setView("writing"),
    showImport: () => setView("import"),
    showFolderOverview: () => setView("folder-overview"),
    closeStudy: () => setView("cards"),
    selectFolder: (id) => {
      library.setActiveFolder(id);
      setView("cards");
      setMobileNav(false);
    },
    openCardForm: library.openCardForm,
    openImportView: library.openImportView,
    openStudySetup: study.openStudySetup,
    openDailyReview: study.openDailyReview,
    retryStudy: study.retryStudy,
    openSpeakingAdd: () => setModal("speaking-add"),
    openSpeakingOverview: () => setModal("speaking-overview"),
    openScheduleAdd: () => setModal("schedule-speaking-add"),
    openScheduleOverview: () => setModal("schedule-speaking-overview"),
    openWritingAdd: () => setModal("writing-add"),
    openWritingOverview: () => setModal("writing-overview"),
  };

  return (
    <>
      <AppShell
        navItems={NAV_ITEMS.map((item) => ({
          ...item,
          onSelect: () => {
            if (item.id === "table-test") {
              setView("table-test");
              tableTest.openSetup();
              setMobileNav(false);
              return;
            }
            setView(item.id);
            setMobileNav(false);
          },
        }))}
        view={view}
        mobileNav={mobileNav}
        onToggleMobileNav={() => setMobileNav(true)}
        onCloseMobileNav={() => setMobileNav(false)}
        folders={library.folders}
        cards={library.cards}
        activeFolder={library.activeFolder}
        onDeleteFolder={library.requestDeleteFolder}
        onRenameFolder={library.requestRenameFolder}
        onSelectFolder={actions.selectFolder}
        onCreateFolder={() => setModal("folder")}
        onUpdateApp={install.updateApp}
        updatingApp={install.updatingApp}
        onInstall={install.installApp}
        isInstalled={install.isInstalled}
      >
        <AppContent
          view={view}
          library={library}
          study={study}
          cardTest={cardTest}
          tableTest={tableTest}
          translation={translation}
          importFlow={importFlow}
          sharing={sharing}
          speaking={speaking}
          scheduleSpeaking={scheduleSpeaking}
          writing={writing}
          examFlow={examFlow}
          practice={practice}
          actions={actions}
        />
      </AppShell>

      <AppModals
        modal={modal}
        setModal={setModal}
        library={library}
        study={study}
        cardTest={cardTest}
        tableTest={tableTest}
        translation={translation}
        sharing={sharing}
        speaking={speaking}
        scheduleSpeaking={scheduleSpeaking}
        writing={writing}
        practice={practice.progress}
      />

      {notice && (
        <div className="toast">
          <CheckCircle2 size={17} />
          {notice}
        </div>
      )}

      {importFlow.loading && (
        <div className="loading-overlay">
          <div className="spinner" />
          <span>Đang xử lý...</span>
        </div>
      )}
    </>
  );
}
