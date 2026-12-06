import initSqlJs, { Database as SqlJsDatabase, SqlValue } from 'sql.js';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export interface Migration {
  version: number;
  name: string;
  sql: string;
}

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial_schema',
    sql: `
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS campaigns (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        world_name TEXT NOT NULL DEFAULT '',
        setting TEXT NOT NULL DEFAULT '',
        narrative_genre TEXT NOT NULL DEFAULT '',
        tone TEXT NOT NULL DEFAULT '',
        main_story TEXT NOT NULL DEFAULT '',
        special_rules TEXT NOT NULL DEFAULT '',
        dm_notes TEXT NOT NULL DEFAULT '',
        cover_image_path TEXT,
        talent_policy TEXT NOT NULL DEFAULT 'optional',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS campaign_lore (
        id TEXT PRIMARY KEY,
        campaign_id TEXT NOT NULL,
        category TEXT NOT NULL,
        title TEXT NOT NULL,
        content TEXT NOT NULL DEFAULT '',
        tags_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS campaign_rules (
        id TEXT PRIMARY KEY,
        campaign_id TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        edition_scope TEXT NOT NULL DEFAULT 'both',
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS players (
        id TEXT PRIMARY KEY,
        campaign_id TEXT,
        name TEXT NOT NULL,
        nickname TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS characters (
        id TEXT PRIMARY KEY,
        campaign_id TEXT,
        player_id TEXT,
        name TEXT NOT NULL,
        edition TEXT NOT NULL DEFAULT '2024',
        level INTEGER NOT NULL DEFAULT 1,
        race_or_species TEXT NOT NULL DEFAULT '',
        character_class TEXT NOT NULL DEFAULT '',
        subclass TEXT NOT NULL DEFAULT '',
        background TEXT NOT NULL DEFAULT '',
        alignment TEXT NOT NULL DEFAULT '',
        portrait_path TEXT,
        ability_method TEXT NOT NULL DEFAULT 'standard_array',
        abilities_json TEXT NOT NULL,
        max_hp INTEGER NOT NULL DEFAULT 10,
        current_hp INTEGER NOT NULL DEFAULT 10,
        armor_class INTEGER NOT NULL DEFAULT 10,
        initiative_bonus INTEGER NOT NULL DEFAULT 0,
        speed TEXT NOT NULL DEFAULT '9m (30 ft)',
        hit_dice TEXT NOT NULL DEFAULT '1d8',
        proficiency_bonus INTEGER NOT NULL DEFAULT 2,
        saving_throws_json TEXT NOT NULL DEFAULT '[]',
        skills_json TEXT NOT NULL DEFAULT '[]',
        languages_json TEXT NOT NULL DEFAULT '[]',
        proficiencies_json TEXT NOT NULL DEFAULT '[]',
        equipment_json TEXT NOT NULL DEFAULT '[]',
        attacks_json TEXT NOT NULL DEFAULT '[]',
        spells_json TEXT NOT NULL DEFAULT '[]',
        features_json TEXT NOT NULL DEFAULT '[]',
        personality_traits TEXT NOT NULL DEFAULT '',
        ideals TEXT NOT NULL DEFAULT '',
        bonds TEXT NOT NULL DEFAULT '',
        flaws TEXT NOT NULL DEFAULT '',
        appearance TEXT NOT NULL DEFAULT '',
        behaviors TEXT NOT NULL DEFAULT '',
        origin TEXT NOT NULL DEFAULT '',
        backstory TEXT NOT NULL DEFAULT '',
        important_events_json TEXT NOT NULL DEFAULT '[]',
        secrets TEXT NOT NULL DEFAULT '',
        goals TEXT NOT NULL DEFAULT '',
        motivations TEXT NOT NULL DEFAULT '',
        narrative_tone TEXT NOT NULL DEFAULT '',
        content_restrictions TEXT NOT NULL DEFAULT '',
        music_profile_json TEXT,
        music_interpretation TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE SET NULL,
        FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS character_relationships (
        id TEXT PRIMARY KEY,
        campaign_id TEXT NOT NULL,
        source_character_id TEXT NOT NULL,
        target_character_id TEXT NOT NULL,
        relationship_type TEXT NOT NULL,
        custom_label TEXT NOT NULL DEFAULT '',
        description TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
        FOREIGN KEY (source_character_id) REFERENCES characters(id) ON DELETE CASCADE,
        FOREIGN KEY (target_character_id) REFERENCES characters(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS music_artists (
        id TEXT PRIMARY KEY,
        character_id TEXT NOT NULL,
        provider TEXT NOT NULL,
        external_id TEXT NOT NULL,
        name TEXT NOT NULL,
        disambiguation TEXT NOT NULL DEFAULT '',
        country TEXT NOT NULL DEFAULT '',
        genres_json TEXT NOT NULL DEFAULT '[]',
        tags_json TEXT NOT NULL DEFAULT '[]',
        image_url TEXT,
        sort_order INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS music_tracks (
        id TEXT PRIMARY KEY,
        character_id TEXT NOT NULL,
        provider TEXT NOT NULL,
        external_id TEXT NOT NULL,
        title TEXT NOT NULL,
        artist_name TEXT NOT NULL,
        artist_external_id TEXT NOT NULL DEFAULT '',
        album_name TEXT NOT NULL DEFAULT '',
        release_external_id TEXT NOT NULL DEFAULT '',
        cover_url TEXT,
        genres_json TEXT NOT NULL DEFAULT '[]',
        tags_json TEXT NOT NULL DEFAULT '[]',
        duration_ms INTEGER,
        sort_order INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS musical_talents (
        id TEXT PRIMARY KEY,
        character_id TEXT NOT NULL,
        name TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'Homebrew Musical',
        description TEXT NOT NULL DEFAULT '',
        musical_origin TEXT NOT NULL DEFAULT '',
        inspirations_json TEXT NOT NULL DEFAULT '[]',
        requirements TEXT NOT NULL DEFAULT '',
        mechanical_effect TEXT NOT NULL DEFAULT '',
        duration TEXT NOT NULL DEFAULT '',
        limitations TEXT NOT NULL DEFAULT '',
        uses_formula TEXT NOT NULL DEFAULT '1/Descanso Longo',
        max_uses INTEGER NOT NULL DEFAULT 1,
        activation_condition TEXT NOT NULL DEFAULT 'Ação Bônus',
        recommended_level INTEGER NOT NULL DEFAULT 1,
        balance_assessment TEXT NOT NULL DEFAULT '',
        balance_score INTEGER NOT NULL DEFAULT 75,
        is_homebrew INTEGER NOT NULL DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'pending',
        dm_notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS character_versions (
        id TEXT PRIMARY KEY,
        character_id TEXT NOT NULL,
        version_number INTEGER NOT NULL,
        section_modified TEXT NOT NULL,
        change_type TEXT NOT NULL,
        description TEXT NOT NULL,
        origin TEXT NOT NULL,
        snapshot_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS wizard_drafts (
        id TEXT PRIMARY KEY,
        payload_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS music_cache (
        cache_key TEXT PRIMARY KEY,
        provider TEXT NOT NULL,
        kind TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `,
  },
  {
    version: 2,
    name: 'music_catalog_source_links',
    sql: `
      ALTER TABLE music_artists ADD COLUMN catalog_url TEXT;
      ALTER TABLE music_tracks ADD COLUMN catalog_url TEXT;
    `,
  },
];

function locateWasmFile(): string {
  const candidates = [
    path.join(process.cwd(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
    path.join(__dirname, '..', '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
    path.join(process.resourcesPath || '', 'sql-wasm.wasm'),
    path.join(process.resourcesPath || '', 'app.asar.unpacked', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
  ];
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return require.resolve('sql.js/dist/sql-wasm.wasm');
}

export class RpgDatabase {
  private db: SqlJsDatabase;
  private dbFilePath: string;
  private backupsDir: string;

  private constructor(db: SqlJsDatabase, dbFilePath: string, backupsDir: string) {
    this.db = db;
    this.dbFilePath = dbFilePath;
    this.backupsDir = backupsDir;
  }

  static async open(dbFilePath: string, backupsDir: string): Promise<RpgDatabase> {
    const wasmPath = locateWasmFile();
    const SQL = await initSqlJs({
      locateFile: () => wasmPath,
    });

    const exists = fs.existsSync(dbFilePath);
    const db = exists ? new SQL.Database(fs.readFileSync(dbFilePath)) : new SQL.Database();
    db.run('PRAGMA foreign_keys = ON;');

    const instance = new RpgDatabase(db, dbFilePath, backupsDir);
    instance.runMigrations(exists);
    return instance;
  }

  private runMigrations(existedBefore: boolean): void {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
    `);

    const appliedRows = this.all<{ version: number }>('SELECT version FROM schema_migrations');
    const appliedSet = new Set(appliedRows.map((r) => r.version));
    const pending = MIGRATIONS.filter((m) => !appliedSet.has(m.version));

    if (pending.length === 0) return;

    if (existedBefore && fs.existsSync(this.dbFilePath)) {
      this.createBackup('pre-migration');
    }

    for (const migration of pending) {
      this.db.run('BEGIN TRANSACTION;');
      try {
        this.db.exec(migration.sql);
        this.db.run(
          'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)',
          [migration.version, migration.name, new Date().toISOString()]
        );
        this.db.run('COMMIT;');
      } catch (err) {
        this.db.run('ROLLBACK;');
        throw err;
      }
    }

    this.persist();
  }

  public persist(): void {
    if (this.dbFilePath === ':memory:') return;
    fs.mkdirSync(path.dirname(this.dbFilePath), { recursive: true });
    const data = this.db.export();
    const tmpFile = `${this.dbFilePath}.${crypto.randomUUID()}.tmp`;
    fs.writeFileSync(tmpFile, Buffer.from(data));
    fs.renameSync(tmpFile, this.dbFilePath);
  }

  public createBackup(label = 'manual'): string {
    if (this.dbFilePath === ':memory:') return '';
    fs.mkdirSync(this.backupsDir, { recursive: true });
    this.persist();
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFile = path.join(this.backupsDir, `rpg-backup-${label}-${stamp}.sqlite`);
    fs.copyFileSync(this.dbFilePath, backupFile);
    return backupFile;
  }

  public async restoreFromBackup(backupPath: string): Promise<void> {
    if (!fs.existsSync(backupPath)) {
      throw new Error('Arquivo de backup não encontrado.');
    }
    const buffer = fs.readFileSync(backupPath);
    if (buffer.subarray(0, 16).toString('ascii') !== 'SQLite format 3\0') {
      throw new Error('Arquivo selecionado não é um banco SQLite válido.');
    }
    const wasmPath = locateWasmFile();
    const SQL = await initSqlJs({ locateFile: () => wasmPath });
    const candidateDb = new SQL.Database(buffer);
    try {
      const integrity = candidateDb.exec('PRAGMA integrity_check;');
      const status = integrity?.[0]?.values?.[0]?.[0];
      if (status !== 'ok') {
        throw new Error('Verificação de integridade do backup falhou.');
      }
      const tables = candidateDb.exec(
        "SELECT name FROM sqlite_master WHERE type='table' AND name='campaigns'"
      );
      if (!tables.length || !tables[0].values.length) {
        throw new Error('O backup não possui a estrutura compatível com o RPG Music Forge.');
      }
    } finally {
      candidateDb.close();
    }

    if (fs.existsSync(this.dbFilePath)) {
      this.createBackup('pre-restore');
    }
    this.db.close();
    fs.copyFileSync(backupPath, this.dbFilePath);
    const reloaded = new SQL.Database(fs.readFileSync(this.dbFilePath));
    reloaded.run('PRAGMA foreign_keys = ON;');
    this.db = reloaded;
    this.runMigrations(true);
  }

  public run(sql: string, params: SqlValue[] = [], autoPersist = true): void {
    const stmt = this.db.prepare(sql);
    try {
      stmt.bind(params);
      stmt.step();
    } finally {
      stmt.free();
    }
    if (autoPersist) {
      this.persist();
    }
  }

  public transaction<T>(fn: () => T): T {
    this.db.run('BEGIN TRANSACTION;');
    try {
      const result = fn();
      this.db.run('COMMIT;');
      this.persist();
      return result;
    } catch (err) {
      this.db.run('ROLLBACK;');
      throw err;
    }
  }

  public get<T extends Record<string, unknown>>(sql: string, params: SqlValue[] = []): T | null {
    const stmt = this.db.prepare(sql);
    try {
      stmt.bind(params);
      if (stmt.step()) {
        return stmt.getAsObject() as T;
      }
      return null;
    } finally {
      stmt.free();
    }
  }

  public all<T extends Record<string, unknown>>(sql: string, params: SqlValue[] = []): T[] {
    const stmt = this.db.prepare(sql);
    const results: T[] = [];
    try {
      stmt.bind(params);
      while (stmt.step()) {
        results.push(stmt.getAsObject() as T);
      }
      return results;
    } finally {
      stmt.free();
    }
  }

  public close(): void {
    this.persist();
    this.db.close();
  }
}
