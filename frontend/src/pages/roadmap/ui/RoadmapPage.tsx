
import { useEffect, useMemo, useState } from "react";
import {
  ReactFlow,
  type Node,
  type Edge,
} from "@xyflow/react";

import "@xyflow/react/dist/style.css";
import "./RoadmapPage.css";

type TopicStatus = "not_started" | "learning" | "done";

interface Topic {
  id: string;
  title: string;
  description: string;
  position: { x: number; y: number };
}

const topics: Topic[] = [
  {
    id: "html",
    title: "HTML",
    description: "Структура веб-страниц и семантика.",
    position: { x: 240, y: 0 },
  },
  {
    id: "css",
    title: "CSS",
    description: "Стилизация страниц и адаптивная вёрстка.",
    position: { x: 240, y: 150 },
  },
  {
    id: "javascript",
    title: "JavaScript",
    description: "Логика и интерактивность веб-приложений.",
    position: { x: 240, y: 300 },
  },
  {
    id: "typescript",
    title: "TypeScript",
    description: "Типизация JavaScript-приложений.",
    position: { x: 80, y: 450 },
  },
  {
    id: "react",
    title: "React",
    description: "Разработка интерфейсов из компонентов.",
    position: { x: 400, y: 450 },
  },
];

const edges: Edge[] = [
  { id: "html-css", source: "html", target: "css", type: "smoothstep" },
  { id: "css-js", source: "css", target: "javascript", type: "smoothstep" },
  { id: "js-ts", source: "javascript", target: "typescript", type: "smoothstep" },
  { id: "js-react", source: "javascript", target: "react", type: "smoothstep" },
];

interface RoadmapPageProps {
  userId: string;
}

export function RoadmapPage({ userId }: RoadmapPageProps) {
  const storageKey = `academy:roadmap:frontend:${userId}`;

  const [statuses, setStatuses] = useState<
    Record<string, TopicStatus>
  >(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(statuses));
    } catch {
      // Хранилище может быть недоступно.
    }
  }, [storageKey, statuses]);

  const nodes: Node[] = useMemo(
    () =>
      topics.map((topic) => ({
        id: topic.id,
        position: topic.position,
        data: { label: topic.title },
        className: `roadmap-node roadmap-node--${statuses[topic.id] ?? "not_started"
          }`,
      })),
    [statuses],
  );

  const selectedTopic = topics.find(
    (topic) => topic.id === selectedId,
  );

  function updateStatus(id: string, status: TopicStatus) {
    setStatuses((current) => ({
      ...current,
      [id]: status,
    }));
  }

  return (
    <main className="roadmap-page">
      <h1 className="roadmap-title">Frontend Roadmap</h1>
      <div className="roadmap-scroll">
        <div className="roadmap-canvas">
          <ReactFlow
            nodes={nodes}
            edges={edges}

            // Фиксированное положение и масштаб
            defaultViewport={{ x: 0, y: 0, zoom: 1.5 }}
            minZoom={1}
            maxZoom={3}
            fitView={false}

            // Запрет перемещения холста
            panOnDrag={false}
            panOnScroll={false}

            // Запрет любого масштабирования
            zoomOnScroll={false}
            zoomOnPinch={false}
            zoomOnDoubleClick={false}

            // Не блокируем обычный скролл страницы
            preventScrolling={false}

            // Узлы неподвижны
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
            edgesReconnectable={false}
            autoPanOnNodeFocus={false}

            // Клик по узлу
            onNodeClick={(_, node) => setSelectedId(node.id)}
            onPaneClick={() => setSelectedId(null)}
          >
            {/* <Background /> */}
          </ReactFlow>

          {selectedTopic && (
            <aside className="roadmap-sidebar">
              <div className="roadmap-sidebar-wrapper">
                <div className="roadmap-sidebar-header">

                  <div className="roadmap-status-actions">
                    <button
                      className="roadmap-btn"
                      type="button"
                      onClick={() =>
                        updateStatus(selectedTopic.id, "not_started")
                      }
                    >
                      Не начато
                    </button>

                    <button
                      className="roadmap-btn"
                      type="button"
                      onClick={() =>
                        updateStatus(selectedTopic.id, "learning")
                      }
                    >
                      Изучаю
                    </button>

                    <button
                      className="roadmap-btn"
                      type="button"
                      onClick={() =>
                        updateStatus(selectedTopic.id, "done")
                      }
                    >
                      Изучено
                    </button>
                  </div>
                  <button
                    className="roadmap-btn"
                    type="button"
                    onClick={() => setSelectedId(null)}
                    aria-label="Закрыть информацию"
                  >
                    ✕
                  </button>
                </div>
                <div className="roadmap-sidebar-body">
                  <div>
                    <h2 className="roadmap-title">{selectedTopic.title}</h2>
                    <p className="roadmap-text">{selectedTopic.description}</p>
                  </div>
                </div>
              </div>

            </aside>
          )}
        </div>
      </div>

    </main>
  );
}
