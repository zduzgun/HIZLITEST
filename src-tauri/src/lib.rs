pub mod depo;
pub mod emf;
pub mod pdf;
pub mod veri_klasoru;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("HIZLITEST başlatılamadı");
}

#[cfg(test)]
mod tests {
    #[test]
    fn duman() {
        assert_eq!(2 + 2, 4);
    }
}
