# Backend setempat AKSARA: Qwen2.5-1.5B + LoRA + retriever + FAISS (CPU sahaja).
FROM python:3.11-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 HF_HOME=/models HOST=0.0.0.0 PORT=7860
RUN pip install torch==2.2.2 --index-url https://download.pytorch.org/whl/cpu
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY fetch_models.py .
RUN python fetch_models.py
COPY app.py .
# Selepas dibina, semua model sudah ada dalam imej: tiada akses HF diperlukan semasa berjalan.
ENV HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1
EXPOSE 7860
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s CMD python -c "import urllib.request,sys;sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:7860/').status==200 else 1)"
CMD ["python", "app.py"]
