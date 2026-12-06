# Compatibilidade do processo GPU no Windows

Os logs do pacote no Windows 10.0.26300 mostraram que o processo GPU sandboxed do Chromium encerra e impede a criação da janela. O binário abriu e manteve uma janela quando iniciado com `--disable-gpu-sandbox`.

O processo principal aplica essa flag somente em Windows builds 26200 e 26300, antes de `app` ficar pronto. Nessas builds o sandbox do processo GPU fica desativado; o renderer continua com `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false` e IPC validado por origem. Em outros builds e sistemas operacionais, a flag não é aplicada.

Essa é uma exceção de compatibilidade, que reduz o isolamento do processo GPU nas duas builds afetadas. Remover a exceção quando uma versão estável do Chromium/Electron corrigir a incompatibilidade. Os outros processos e controles de segurança continuam habilitados.
