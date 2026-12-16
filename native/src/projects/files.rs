// Copyright (c) 2026 NeelFrostrain. All rights reserved.
use napi_derive::napi;
use std::fs;
use std::path::Path;
use crate::projects::launch::locate_uproject_file_native;
use crate::security::path_guard::is_path_within_directory_native;

#[napi(object)]
pub struct NativeProjectTextFileResult {
  pub success: bool,
  pub content: String,
  pub error: Option<String>,
}

#[napi(object)]
pub struct NativeProjectWriteResult {
  pub success: bool,
  pub error: Option<String>,
  pub engine_association: Option<String>,
}

#[napi]
pub fn export_asset_report_native(target_file: String, report_content: String) -> bool {
  let p = Path::new(&target_file);
  if let Some(parent) = p.parent() {
    let _ = fs::create_dir_all(parent);
  }
  fs::write(p, report_content).is_ok()
}

#[napi]
pub fn resolve_project_config_path_native(project_path: String) -> String {
  let root = Path::new(&project_path);
  let config_dir = root.join("Config");
  let candidates = ["DefaultEngine.ini", "DefaultGame.ini", "DefaultInput.ini"];
  for file in &candidates {
    let full = config_dir.join(file);
    if full.exists() {
      return full.to_string_lossy().into_owned();
    }
  }
  config_dir.join("DefaultEngine.ini").to_string_lossy().into_owned()
}

#[napi]
pub fn resolve_project_uproject_path_native(project_path: String) -> Option<String> {
  locate_uproject_file_native(project_path)
}

#[napi]
pub fn read_project_text_file_native(file_path: String, project_path: String) -> NativeProjectTextFileResult {
  let child = Path::new(&file_path);

  if !is_path_within_directory_native(file_path.clone(), project_path.clone()) {
    return NativeProjectTextFileResult {
      success: false,
      content: String::new(),
      error: Some("File is outside project directory".to_string()),
    };
  }

  if !child.is_file() {
    return NativeProjectTextFileResult {
      success: false,
      content: String::new(),
      error: Some("File not found or not a file".to_string()),
    };
  }

  match fs::read_to_string(child) {
    Ok(content) => NativeProjectTextFileResult {
      success: true,
      content,
      error: None,
    },
    Err(e) => NativeProjectTextFileResult {
      success: false,
      content: String::new(),
      error: Some(e.to_string()),
    },
  }
}

#[napi]
pub fn write_project_text_file_native(
  file_path: String,
  content: String,
  project_path: String,
) -> NativeProjectWriteResult {
  if !is_path_within_directory_native(file_path.clone(), project_path.clone()) {
    return NativeProjectWriteResult {
      success: false,
      error: Some("File is outside project directory".to_string()),
      engine_association: None,
    };
  }

  let child = Path::new(&file_path);
  if let Some(parent) = child.parent() {
    let _ = fs::create_dir_all(parent);
  }

  if let Err(e) = fs::write(child, &content) {
    return NativeProjectWriteResult {
      success: false,
      error: Some(e.to_string()),
      engine_association: None,
    };
  }

  let mut engine_association = None;
  if file_path.ends_with(".uproject") {
    if let Ok(json) = serde_json::from_str::<serde_json::Value>(&content) {
      if let Some(assoc) = json.get("EngineAssociation").and_then(|v| v.as_str()) {
        engine_association = Some(assoc.to_string());
      }
    }
  }

  NativeProjectWriteResult {
    success: true,
    error: None,
    engine_association,
  }
}

#[napi]
pub async fn read_project_text_file_native_async(
  file_path: String,
  project_path: String,
) -> NativeProjectTextFileResult {
  napi::tokio::task::spawn_blocking(move || read_project_text_file_native(file_path, project_path))
    .await
    .unwrap_or_else(|e| NativeProjectTextFileResult {
      success: false,
      content: String::new(),
      error: Some(format!("Task failed: {}", e)),
    })
}

#[napi]
pub async fn write_project_text_file_native_async(
  file_path: String,
  content: String,
  project_path: String,
) -> NativeProjectWriteResult {
  napi::tokio::task::spawn_blocking(move || {
    write_project_text_file_native(file_path, content, project_path)
  })
  .await
  .unwrap_or_else(|e| NativeProjectWriteResult {
    success: false,
    error: Some(format!("Task failed: {}", e)),
    engine_association: None,
  })
}

#[napi]
pub fn prepare_project_subfolder_native(project_path: String, subfolder: String) -> Option<String> {
  if subfolder.is_empty() || subfolder.contains("..") || Path::new(&subfolder).is_absolute() {
    return None;
  }

  let parent = Path::new(&project_path);
  let target = parent.join(&subfolder);

  let target_str = target.to_string_lossy().into_owned();
  if !is_path_within_directory_native(target_str.clone(), project_path) {
    return None;
  }

  if !target.exists() {
    let _ = fs::create_dir_all(&target);
  }

  Some(target_str)
}

#[napi(object)]
pub struct NativeProjectFileEntry {
  pub name: String,
  pub relative_path: String,
  pub is_directory: bool,
  pub size_bytes: f64,
}

#[napi(object)]
pub struct NativeProjectListFilesResult {
  pub success: bool,
  pub entries: Vec<NativeProjectFileEntry>,
  pub error: Option<String>,
}

#[napi(object)]
pub struct NativeProjectCommandResult {
  pub success: bool,
  pub exit_code: Option<i32>,
  pub stdout: String,
  pub stderr: String,
  pub error: Option<String>,
}

#[napi]
pub async fn list_project_files_native(
  project_path: String,
  sub_dir: Option<String>,
) -> NativeProjectListFilesResult {
  napi::tokio::task::spawn_blocking(move || {
    let sub = sub_dir.unwrap_or_default();
    let root = Path::new(&project_path);
    let target = if sub.trim().is_empty() {
      root.to_path_buf()
    } else {
      root.join(sub.trim())
    };
    let target_str = target.to_string_lossy().into_owned();
    if !is_path_within_directory_native(target_str, project_path.clone()) {
      return NativeProjectListFilesResult {
        success: false,
        entries: vec![],
        error: Some("Directory is outside project directory".to_string()),
      };
    }
    if !target.exists() {
      return NativeProjectListFilesResult {
        success: false,
        entries: vec![],
        error: Some(format!("Directory not found: {}", sub)),
      };
    }
    let Ok(read_dir) = fs::read_dir(&target) else {
      return NativeProjectListFilesResult {
        success: false,
        entries: vec![],
        error: Some("Failed to read directory".to_string()),
      };
    };

    let mut entries: Vec<NativeProjectFileEntry> = Vec::new();
    for item in read_dir.flatten() {
      let name = item.file_name().to_string_lossy().into_owned();
      if name.starts_with(".git") || name == "node_modules" {
        continue;
      }
      let full = item.path();
      let is_dir = item.file_type().map(|t| t.is_dir()).unwrap_or(false);
      let size_bytes = if is_dir {
        0.0
      } else {
        item.metadata().map(|m| m.len() as f64).unwrap_or(0.0)
      };
      let rel = full
        .strip_prefix(root)
        .map(|p| p.to_string_lossy().into_owned())
        .unwrap_or_else(|_| name.clone());
      entries.push(NativeProjectFileEntry {
        name,
        relative_path: rel,
        is_directory: is_dir,
        size_bytes,
      });
      if entries.len() >= 200 {
        break;
      }
    }
    entries.sort_by(|a, b| {
      b.is_directory
        .cmp(&a.is_directory)
        .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });

    NativeProjectListFilesResult {
      success: true,
      entries,
      error: None,
    }
  })
  .await
  .unwrap_or_else(|e| NativeProjectListFilesResult {
    success: false,
    entries: vec![],
    error: Some(format!("Task failed: {}", e)),
  })
}

#[napi]
pub async fn run_project_command_native(
  project_path: String,
  command: String,
) -> NativeProjectCommandResult {
  let trimmed = command.trim().to_string();
  if trimmed.is_empty() {
    return NativeProjectCommandResult {
      success: false,
      exit_code: None,
      stdout: String::new(),
      stderr: String::new(),
      error: Some("Empty command".to_string()),
    };
  }

  napi::tokio::task::spawn_blocking(move || {
    let root = Path::new(&project_path);
    if !root.exists() {
      return NativeProjectCommandResult {
        success: false,
        exit_code: None,
        stdout: String::new(),
        stderr: String::new(),
        error: Some("Project folder not found".to_string()),
      };
    }

    let mut cmd = if cfg!(target_os = "windows") {
      let mut c = std::process::Command::new("cmd");
      c.args(["/C", &trimmed]);
      #[cfg(target_os = "windows")]
      {
        use std::os::windows::process::CommandExt;
        c.creation_flags(0x08000000); // CREATE_NO_WINDOW
      }
      c
    } else {
      let mut c = std::process::Command::new("sh");
      c.args(["-c", &trimmed]);
      c
    };

    cmd
      .current_dir(root)
      .stdin(std::process::Stdio::null())
      .stdout(std::process::Stdio::piped())
      .stderr(std::process::Stdio::piped());

    match cmd.spawn() {
      Ok(mut child) => {
        let start = std::time::Instant::now();
        let timeout = std::time::Duration::from_secs(30);
        loop {
          match child.try_wait() {
            Ok(Some(_)) => {
              let output = child.wait_with_output();
              return match output {
                Ok(out) => {
                  let code = out.status.code();
                  let stdout = String::from_utf8_lossy(&out.stdout).into_owned();
                  let stderr = String::from_utf8_lossy(&out.stderr).into_owned();
                  let ok = out.status.success();
                  NativeProjectCommandResult {
                    success: ok,
                    exit_code: code,
                    stdout,
                    stderr,
                    error: if ok {
                      None
                    } else {
                      Some(format!("Command exited with code {:?}", code))
                    },
                  }
                }
                Err(e) => NativeProjectCommandResult {
                  success: false,
                  exit_code: None,
                  stdout: String::new(),
                  stderr: String::new(),
                  error: Some(e.to_string()),
                },
              };
            }
            Ok(None) => {
              if start.elapsed() >= timeout {
                let _ = child.kill();
                let _ = child.wait();
                return NativeProjectCommandResult {
                  success: false,
                  exit_code: None,
                  stdout: String::new(),
                  stderr: String::new(),
                  error: Some("Command timed out after 30s".to_string()),
                };
              }
              std::thread::sleep(std::time::Duration::from_millis(50));
            }
            Err(e) => {
              return NativeProjectCommandResult {
                success: false,
                exit_code: None,
                stdout: String::new(),
                stderr: String::new(),
                error: Some(e.to_string()),
              };
            }
          }
        }
      }
      Err(e) => NativeProjectCommandResult {
        success: false,
        exit_code: None,
        stdout: String::new(),
        stderr: String::new(),
        error: Some(e.to_string()),
      },
    }
  })
  .await
  .unwrap_or_else(|e| NativeProjectCommandResult {
    success: false,
    exit_code: None,
    stdout: String::new(),
    stderr: String::new(),
    error: Some(format!("Task failed: {}", e)),
  })
}
