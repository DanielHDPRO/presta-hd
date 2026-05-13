from PIL import Image
import os

input_path = r"C:\Users\DanielHD\.gemini\antigravity\brain\5a567f6b-89eb-4942-8f91-67aac1f7af30\prestahd_final_banner_v3_1778014525417.png"
output_path = r"C:\Users\DanielHD\.gemini\antigravity\brain\5a567f6b-89eb-4942-8f91-67aac1f7af30\prestahd_1024x500.png"

try:
    img = Image.open(input_path)
    img = img.resize((1024, 500), Image.Resampling.LANCZOS)
    img.save(output_path, "PNG")
    print(f"Imagen guardada con éxito en: {output_path}")
except Exception as e:
    print(f"Error: {e}")
