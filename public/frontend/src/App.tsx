import { useEffect, useRef, useState } from "react";
import "./index.css";

type MessageType = "success" | "error" | "warning" | "";
type LogType = "info" | "error" | "success";

interface Message {
  text: string;
  type: MessageType;
}

interface Log {
  text: string;
  type: LogType;
}

function App() {
  const [projectName, setProjectName] = useState("");
  const [message, setMessage] = useState<Message>({ text: "", type: "" });
  const [logs, setLogs] = useState<Log[]>([]);

  const logsRef = useRef<HTMLDivElement>(null);
  const evtSourceRef = useRef<EventSource | null>(null);

  // Estilos
  const messageStyles: Record<MessageType, string> = {
    success: "bg-green-100 text-green-800 border border-green-300",
    error: "bg-red-100 text-red-800 border border-red-300",
    warning: "bg-yellow-100 text-yellow-800 border border-yellow-300",
    "": "",
  };

  const logStyles: Record<LogType, string> = {
    info: "text-white",
    error: "text-red-400",
    success: "text-green-400",
  };

  // ===================== SSE: Inicia la conexión =====================
  const initSSE = () => {
    if (!projectName) return;

    evtSourceRef.current?.close();

    const evtSource = new EventSource(`http://localhost:3001/log?project=${encodeURIComponent(projectName)}`);
    evtSourceRef.current = evtSource;

    evtSource.onmessage = (event) => {
      const text = event.data;
      let type: LogType = "info";

      if (text.includes("❌") || text.toLowerCase().includes("error")) type = "error";
      if (text.includes("✅")) type = "success";

      setLogs((prev) => [...prev, { text, type }]);
    };

    evtSource.onerror = () => {
      setLogs((prev) => [
        ...prev,
        { text: "[Error en la conexión SSE, reintentando...]", type: "error" },
      ]);
      evtSource.close();
    };
  };

  // ===================== Auto-scroll =====================
  useEffect(() => {
    if (logsRef.current) logsRef.current.scrollTop = logsRef.current.scrollHeight;
  }, [logs]);

  // ===================== Generar proyecto + descargar ZIP =====================
  const handleGenerate = async () => {
    if (!projectName) {
      setMessage({ text: "❌ Debes ingresar un nombre de proyecto", type: "error" });
      return;
    }

    setLogs([]);
    setMessage({ text: "⏳ Generando proyecto...", type: "warning" });

    initSSE();

    try {
      // 1️⃣ Generar proyecto
      const resGenerate = await fetch("http://localhost:3001/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectName }),
      });

      if (!resGenerate.ok) {
        const errorText = await resGenerate.text();
        throw new Error(errorText);
      }

      setMessage({ text: "📦 Proyecto generado, creando ZIP...", type: "warning" });

      // 2️⃣ Descargar ZIP
      const resZip = await fetch(`http://localhost:3001/download-zip/${encodeURIComponent(projectName)}`);
      if (!resZip.ok) {
        const errorText = await resZip.text();
        throw new Error(errorText);
      }

      const blob = await resZip.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${projectName}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      setMessage({ text: `✅ Proyecto "${projectName}" descargado con éxito 🚀`, type: "success" });
    } catch (err) {
      console.error("❌ Error:", err);
      setMessage({ text: `❌ ${err}`, type: "error" });
    }
  };

  // ===================== Render =====================
  return (
    <div className="flex flex-col min-h-screen">
      <header className="bg-gradient-to-r from-blue-600 to-blue-400 text-white py-4 shadow-md">
        <div className="container mx-auto px-4 flex justify-between items-center">
          <h1 className="text-xl font-bold">⚡ Playwright Project Generator</h1>
        </div>
      </header>

      <main className="flex-grow flex items-center justify-center bg-gray-100">
        <div className="bg-white shadow-xl rounded-2xl p-8 max-w-lg w-full text-center">
          <h2 className="text-3xl font-bold mb-6 text-blue-700">Generador de Proyectos</h2>

          {message.text && (
            <div className={`mb-4 p-3 rounded-lg text-sm ${messageStyles[message.type]}`}>
              {message.text}
            </div>
          )}

          <div className="space-y-4 text-left">
            <div>
              <label className="block mb-1 font-medium text-gray-700">📦 Nombre del proyecto</label>
              <input
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="border p-2 w-full rounded-lg focus:ring-2 focus:ring-blue-400 focus:outline-none"
                placeholder="mi-proyecto"
              />
            </div>

            <button
              onClick={handleGenerate}
              className="w-full mt-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-lg transition"
            >
              🚀 Generar y Descargar ZIP
            </button>
          </div>
        </div>
      </main>

      <div style={{ padding: "20px" }}>
        <h2>Logs de creación del proyecto</h2>
        <div
          ref={logsRef}
          style={{
            background: "#1e1e1e",
            color: "#fff",
            padding: "15px",
            maxHeight: "70vh",
            overflowY: "auto",
            fontFamily: "monospace",
            whiteSpace: "pre-wrap",
            wordWrap: "break-word",
          }}
        >
          {logs.map((log, idx) => (
            <div key={idx} className={logStyles[log.type]}>
              {log.text}
            </div>
          ))}
        </div>
      </div>

      <footer className="bg-gray-900 text-gray-400 text-center py-4">
        <p>
          © {new Date().getFullYear()} Playwright Generator · Construido con{" "}
          <span className="text-blue-400">React + Tailwind</span>
        </p>
      </footer>
    </div>
  );
}

export default App;
