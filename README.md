# Odpady Kamenice

Neoficiální interaktivní kalendář svozu odpadu pro obec Kamenice (2027).
Vyberte skupinu osad a druhy svozu. Při souběhu více svozů se den zobrazí ve více barvách.
Volba se ukládá pouze v prohlížeči.

- Roční kalendář ve třech sloupcích a čtyřech řádcích, na menších obrazovkách přizpůsobený šířce.
- Filtr čtrnáctidenního a měsíčního směsného odpadu, BIO, nebezpečného a velkoobjemového odpadu, chatařského svozu a odvozu vánočních stromků.
- Stažení vybraného ročního kalendáře v PDF A4, kartičky s termíny v PDF A6 (případně více stran) a souboru ICS pro import do kalendáře.
- Všechny výpočty a exporty probíhají v prohlížeči. Žádné API, databáze, externí skripty ani analytika.
- PDF se generuje přímo ke stažení jako ostrý rastrový dokument (288 dpi), ne jako editovatelný text.

## Nasazení na domácím serveru

Požadavky: Linux, Git, Bash, curl, Docker Engine a Docker Compose v2 (s podporou `up --wait`).
Výchozí port serveru je **8098**, uvnitř kontejneru **8080**.

První instalace:

```bash
sudo mkdir -p /opt/odpady_kamenice
sudo curl -fsSL https://raw.githubusercontent.com/macikm/odpady-kamenice/main/update.sh -o /opt/odpady_kamenice/update.sh
sudo bash /opt/odpady_kamenice/update.sh
```

Skript stáhne aktuální verzi větve `main` do složky `releases/<commit>`, postaví image a spustí pouze kontejner tohoto projektu.
Odkaz `current` aktualizuje až po úspěšné kontrole dostupnosti; při selhání se pokusí obnovit původní verzi.
Starší verze ponechává na disku. Při aktualizaci nepřepisuje lokální konfiguraci `.env`.

Další aktualizace:

```bash
sudo bash /opt/odpady_kamenice/current/update.sh
```

Kontrola dostupnosti:

```bash
curl -fsS http://127.0.0.1:8098/healthz
```

### Cloudflare Tunnel

Výchozí konfigurace zpřístupňuje web pouze na loopback rozhraní hostitele. V Cloudflare Tunnel nastavte vlastní veřejný hostname a službu typu HTTP s adresou `http://127.0.0.1:8098`, pokud cloudflared běží přímo na stejném hostiteli.
Pokud cloudflared běží v samostatném kontejneru, jeho localhost není localhost hostitele. Zajistěte propojení přes vhodnou Docker síť nebo nastavte dostupnou interní adresu hostitele a omezte přístup firewallem. Není nutné otevírat port na routeru.

Při změně portu nebo interní adresy upravte `/opt/odpady_kamenice/.env` a znovu spusťte aktualizaci:

```dotenv
PORT=8098
BIND_ADDRESS=127.0.0.1
```

### Lokální spuštění bez Dockeru

Stačí libovolný statický HTTP server nad adresářem `web/`, například:

```bash
python3 -m http.server 8098 --bind 127.0.0.1 --directory web
```

Přímé otevření HTML přes `file://` není podporováno (JS moduly a načítání JSON vyžadují HTTP).

## Aktualizace svozových dat

Jediným zdrojem termínů v aplikaci je `web/data/2027.json`, z něhož se odvozuje kalendář, detail dne, seznam PDF i ICS.
Soubor `web/data/index.json` obsahuje dostupné roky a výchozí rok. Pro další rok přidejte nový JSON, upravte index a ověřte rozpis proti oficiálnímu dokumentu. 

- Směsný odpad a chatařský svoz mají podle skupiny svozový den úterý, středa nebo čtvrtek.
- BIO má samostatný den svozu, který není vždy totožný se dnem směsného odpadu.
- Nebezpečný, velkoobjemový odpad a vánoční stromky mají společné termíny.
- Svoz stromků probíhá od separačních míst; řiďte se pokyny obce.
- Termíny jsou explicitně převzaté z [oficiálního kalendáře obce na rok 2027](https://www.kamenice.cz/file/4879296), nikoliv dopočítávané pravidelnou periodou. V případě rozdílů je závazná informace obce.

## Testy

```bash
npm test
bash -n update.sh
```

Volitelný test reálného prohlížeče (vyžaduje Node.js, Playwright a Chromium):

```bash
npm install --no-save playwright
npx playwright install chromium
TEST_URL=http://127.0.0.1:8098 node tests/browser-smoke.cjs
```

Web není oficiálním webem obce Kamenice. 

[Zdrojový kód](https://github.com/macikm/odpady-kamenice) · [Koupit autorovi pizzu](https://buymeacoffee.com/martinmacko)
