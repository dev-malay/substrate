import type { Metadata } from "next";
import { PlaygroundApp } from "./PlaygroundApp";
import "./playground.css";
import "./playground-inspector.css";
import "./playground-v2.css";

export const metadata: Metadata = {
  title: "Playground",
  description:
    "A guided playground for the real Substrate API: chat with a live three-node Raft cluster, inspect assembled context, explore the knowledge graph, close the learning loop, and drive cluster operations.",
};

export default function PlaygroundPage() {
  return <PlaygroundApp />;
}
