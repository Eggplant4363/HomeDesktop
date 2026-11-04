//! 插件发现：扫描插件目录、解析 manifest（含 provider 子插件展平）。
//!
//! 设计：manifest → PluginInfo 的映射集中在三个构造函数里
//! （普通插件 / provider 容器 / provider 子插件），扫描流程只负责遍历与去重。
//! 「是否内置」由调用方按目录优先级显式传入，扫描本身不推断。

use crate::schema::*;
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};

// ---------- manifest → PluginInfo 映射 ----------

/// 普通插件（icon / widget / 非容器的 provider）
fn plugin_info_from(m: &Manifest, dir: &str, builtin: bool) -> PluginInfo {
    PluginInfo {
        id: m.id.clone(),
        name: m.name.clone(),
        version: m.version.clone(),
        plugin_type: m.plugin_type.clone(),
        emoji: m.emoji.clone(),
        actions: m.actions.clone(),
        widget_component: m.widget_component.clone(),
        widget_file: m.widget_file.clone(),
        widget_element: m.widget_element.clone(),
        sizes: m.sizes.clone(),
        settings: m.settings.clone(),
        builtin,
        provider_id: None,
        provider_name: None,
        domain: m.domain.clone(),
        dir: Some(dir.to_string()),
    }
}

/// provider 容器：前端用于「二级菜单分组 + 共享设置」，自身不挂图标/组件
fn provider_info_from(m: &Manifest, dir: &str, builtin: bool) -> PluginInfo {
    PluginInfo {
        id: m.id.clone(),
        name: m.name.clone(),
        version: m.version.clone(),
        plugin_type: "provider".into(),
        emoji: m.emoji.clone(),
        actions: Vec::new(),
        widget_component: None,
        widget_file: None,
        widget_element: None,
        sizes: Vec::new(),
        settings: m.settings.clone(),
        builtin,
        provider_id: None,
        provider_name: None,
        domain: None,
        dir: Some(dir.to_string()),
    }
}

/// provider 子插件：继承父 id/名称/版本与插件目录
fn sub_plugin_from(parent: &Manifest, sub: &SubManifest, dir: &str, builtin: bool) -> PluginInfo {
    PluginInfo {
        id: sub.id.clone(),
        name: sub.name.clone(),
        version: parent.version.clone(),
        plugin_type: sub.plugin_type.clone(),
        emoji: sub.emoji.clone(),
        actions: sub.actions.clone(),
        widget_component: sub.widget_component.clone(),
        widget_file: sub.widget_file.clone(),
        widget_element: sub.widget_element.clone(),
        sizes: sub.sizes.clone(),
        settings: sub.settings.clone(),
        builtin,
        provider_id: Some(parent.id.clone()),
        provider_name: Some(parent.name.clone()),
        domain: sub.domain.clone(),
        dir: Some(dir.to_string()),
    }
}

// ---------- 插件发现 ----------

/// 扫描单个插件目录，将合法 manifest 加入 out（按 id 去重，先到先得）。
/// `builtin` 由调用方按目录优先级传入（用户数据目录 = false，资源/开发目录 = true）。
pub fn scan_plugin_dir(
    dir: &Path,
    builtin: bool,
    seen: &mut HashSet<String>,
    out: &mut Vec<PluginInfo>,
) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let manifest_path = entry.path().join("manifest.json");
        if !manifest_path.is_file() {
            continue;
        }
        let text = match fs::read_to_string(&manifest_path) {
            Ok(text) => text,
            Err(e) => {
                eprintln!(
                    "[homedesktop] read manifest {} failed: {e}",
                    manifest_path.display()
                );
                continue;
            }
        };
        let m: Manifest = match serde_json::from_str(&text) {
            Ok(m) => m,
            Err(e) => {
                eprintln!(
                    "[homedesktop] invalid plugin manifest {}: {e}",
                    manifest_path.display()
                );
                continue;
            }
        };
        let dir = entry.path().to_string_lossy().into_owned();

        if m.plugins.is_empty() {
            if seen.insert(m.id.clone()) {
                out.push(plugin_info_from(&m, &dir, builtin));
            }
            continue;
        }

        // provider 容器 + 逐个展平子插件
        if seen.insert(m.id.clone()) {
            out.push(provider_info_from(&m, &dir, builtin));
        }
        // provider 容器 + 逐个展平子插件（借用，避免移动 m.plugins）
        for sub in &m.plugins {
            if seen.insert(sub.id.clone()) {
                out.push(sub_plugin_from(&m, sub, &dir, builtin));
            }
        }
    }
}

/// 按优先级顺序扫描多个插件目录（纯函数，便于单测）
pub fn collect_plugins(dirs: &[PathBuf]) -> Vec<PluginInfo> {
    collect_plugins_with_builtin(dirs)
        .into_iter()
        .map(|(p, _)| p)
        .collect()
}

/// 同 collect_plugins，但返回 (PluginInfo, 是否内置)。
/// 内置 = 来自非用户数据目录（索引 > 0）的插件（M11：内置不可卸载）。
pub fn collect_plugins_with_builtin(dirs: &[PathBuf]) -> Vec<(PluginInfo, bool)> {
    let mut plugins: Vec<PluginInfo> = Vec::new();
    let mut seen: HashSet<String> = HashSet::new();
    for (i, dir) in dirs.iter().enumerate() {
        if dir.is_dir() {
            scan_plugin_dir(dir, i != 0, &mut seen, &mut plugins);
        }
    }
    plugins.into_iter().map(|p| (p.clone(), p.builtin)).collect()
}
