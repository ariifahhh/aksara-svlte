"""Muat turun artifak daripada Space HF awam dan model asas Qwen (dijalankan semasa docker build)."""
from huggingface_hub import snapshot_download

SPACE = "Warisan2026/QA_Proverbs"
snapshot_download(
    repo_id=SPACE, repo_type="space", local_dir="/app",
    allow_patterns=["artifacts/faiss.index", "artifacts/passages.jsonl",
                    "artifacts/retriever_model/*", "artifacts/qwen-peribahasa-lora/*"],
    ignore_patterns=["artifacts/qwen-peribahasa-lora/checkpoint-*", "artifacts/qwen-peribahasa-lora/runs/*"],
)
snapshot_download(repo_id="Qwen/Qwen2.5-1.5B-Instruct",
                  allow_patterns=["*.json", "*.safetensors", "merges.txt", "vocab.txt"])
print("siap")
