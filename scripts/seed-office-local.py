from pathlib import Path
from docx import Document
from openpyxl import Workbook
from pptx import Presentation
root=Path(__file__).resolve().parent.parent/'.data/office-local/documents'
root.mkdir(parents=True,exist_ok=True)
for engine in ['onlyoffice','collabora']:
    file=root/(engine+'-documento.docx')
    if not file.exists():
        document=Document();document.add_heading('Documento local do Beta',0)
        document.add_paragraph('Arquivo de desenvolvimento. Edite este texto para validar o salvamento local.')
        document.save(file)
    file=root/(engine+'-planilha.xlsx')
    if not file.exists():
        book=Workbook();sheet=book.active;sheet.title='Desenvolvimento'
        sheet.append(['Item','Quantidade']);sheet.append(['Teste local',10]);sheet.append(['Outro item',20]);sheet.append(['Total','=SUM(B2:B3)']);sheet.column_dimensions['A'].width=30
        book.save(file)
    file=root/(engine+'-apresentacao.pptx')
    if not file.exists():
        deck=Presentation();slide=deck.slides.add_slide(deck.slide_layouts[0])
        slide.shapes.title.text='Beta Office local';slide.placeholders[1].text='Apresentação de desenvolvimento nesta máquina'
        deck.save(file)
print('Seis documentos locais disponíveis. Arquivos existentes foram preservados.')
