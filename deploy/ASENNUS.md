# Asennus pilvipalvelimelle

Sovellus ajetaan Dockerilla pienellä Linux-virtuaalipalvelimella (VPS). Caddy hoitaa HTTPS:n ja
hakee varmenteen automaattisesti. Koko data on yhdessä SQLite-tiedostossa, joten erillistä
tietokantapalvelua ei tarvita.

## 1. Hanki palvelin

Suositus on pienin Linux-palvelin suomalaisessa konesalissa, jolloin data pysyy Suomessa:

| Palveluntarjoaja | Konesali | Riittävä koko | Hinta noin |
|---|---|---|---|
| UpCloud | Helsinki | 1 CPU / 2 GB | 7–10 €/kk |
| Hetzner Cloud | Helsinki | CX22 (2 CPU / 4 GB) | 4–6 €/kk |

- Käyttöjärjestelmäksi valitaan **Ubuntu 24.04**.
- Ota palveluntarjoajan **automaattiset varmuuskopiot** käyttöön (noin 20 % lisähinta). Ne
  suojaavat, jos koko palvelin menetetään.
- Lisää luonnin yhteydessä oma SSH-avaimesi. Salasanakirjautumista ei tarvita.

## 2. Osoite (DNS)

Lisää verkkotunnuksesi DNS-asetuksiin A-tietue, esim. `huolto.<oma-verkkotunnus>.fi`, joka
osoittaa palvelimen IP-osoitteeseen. Tietueen pitää toimia ennen käynnistystä, jotta Caddy saa varmenteen.

## 3. Asenna Docker ja palomuuri

Kirjaudu palvelimelle (`ssh root@<IP>`) ja aja:

```bash
apt update && apt -y upgrade
curl -fsSL https://get.docker.com | sh
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
```

## 4. Siirrä sovellus palvelimelle

Aja omalla koneella projektikansiossa (`app/log`):

```bash
rsync -av --exclude node_modules --exclude .next --exclude data --exclude .claude ./ root@<IP>:/opt/moottorihuolto/
```

## 5. Käynnistä

Palvelimella:

```bash
cd /opt/moottorihuolto/deploy
cp .env.example .env && nano .env          # aseta DOMAIN=huolto.<oma-verkkotunnus>.fi
mkdir -p data && chown 1000:1000 data       # sovellus ajetaan käyttäjänä uid 1000
docker compose up -d --build
```

Avaa `https://huolto.<oma-verkkotunnus>.fi`. Ensimmäisellä kerralla sovellus pyytää luomaan
pääkäyttäjän. Tee se heti, ettei kukaan muu ehdi ensin. Täytä sen jälkeen kohdassa
**Asetukset** yrityksen tiedot (Y-tunnus, IBAN, tuntihinta) ja lisää mekaanikot.

## 6. Päivittäinen varmuuskopio

```bash
crontab -e
# lisää rivi:
30 2 * * * /opt/moottorihuolto/deploy/backup.sh >> /var/log/moottorihuolto-backup.log 2>&1
```

Kopiot tallentuvat kansioon `/opt/moottorihuolto/deploy/data/backups/`, ja niitä säilytetään 30 päivää.
Kopion voi hakea omalle koneelle esimerkiksi näin:

```bash
rsync -av root@<IP>:/opt/moottorihuolto/deploy/data/backups/ ./varmuuskopiot/
```

**Palautus**: pysäytä sovellus (`docker compose stop app`), kopioi haluttu kopio tiedoston
`data/moottorihuolto.db` päälle, poista `data/moottorihuolto.db-wal` ja `-shm` ja käynnistä
(`docker compose start app`).

## Päivitykset

Kun sovellukseen tulee muutoksia, aja omalla koneella sama `rsync`-komento kuin kohdassa 4 ja sitten palvelimella:

```bash
cd /opt/moottorihuolto/deploy && docker compose up -d --build
```

Tietokanta säilyy päivityksissä, koska se on `deploy/data`-kansiossa konttien ulkopuolella.

## Vianetsintä

```bash
docker compose ps              # ovatko palvelut käynnissä
docker compose logs -f app     # sovelluksen loki
docker compose logs -f caddy   # HTTPS-/varmenneongelmat (tarkista DNS)
```
