"""A plain window that writes down everything the mouse and keyboard do to it.

  reach.py LOG           one JSON line for each event: [ms since 1970, what, x, y, key or button]
  reach.py LOG scenes    also shows another scene 80 ms after each click
"""
import json, sys, time, tkinter as tk

log = open(sys.argv[1], 'a', buffering=1)
def note(what, e): log.write(json.dumps([int(time.time() * 1000), what, e.x, e.y, e.keysym if what.startswith('key') else e.num]) + '\n')
r = tk.Tk(); r.title('TESTGAME'); r.geometry('640x480+240+160'); r.resizable(False, False)
c = tk.Canvas(r, width=640, height=480, bg='#dfe9d8', highlightthickness=0); c.pack()
c.create_rectangle(100, 100, 200, 200, fill='#a33'); c.create_oval(400, 250, 500, 350, fill='#36a')
field = tk.Entry(r, font=('Noto Sans CJK SC', 16)); c.create_window(320, 430, window=field, width=300)
c.bind('<Button>', lambda e: note('down', e)); c.bind('<ButtonRelease>', lambda e: note('up', e))
c.bind('<Motion>', lambda e: note('move', e))
r.bind('<KeyPress>', lambda e: note('key', e)); r.bind('<KeyRelease>', lambda e: note('keyup', e))
def scene(e):
    r.after(80, lambda: c.configure(bg='#223366' if c['bg'] == '#dfe9d8' else '#dfe9d8'))
if len(sys.argv) > 2: c.bind('<ButtonRelease>', scene, add='+')
last = ['']
def words():
    if field.get() != last[0]:
        last[0] = field.get(); log.write(json.dumps([int(time.time() * 1000), 'text', 0, 0, last[0]], ensure_ascii=False) + '\n')
    r.after(50, words)
words(); r.mainloop()
