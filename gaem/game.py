import pygame
import settings

class Game:
    def __init__(self):
        pygame.init()
        pygame.display.set_caption(settings.Title)

        self.fullscreen = settings.Start_Fullscreen
        self.window_size = settings.Window_Size
        self.screen = None
        self.set_display_mode()
        self.clock = pygame.time.Clock()
        self.running = True
    def set_display_mode(self):
        if self.fullscreen:
            self.screen = pygame.display.set_mode((0, 0), pygame.FULLSCREEN)
        else:
            self.screen = pygame.display.set_mode(self.window_size, pygame.RESIZABLE)
    def toggle_fullscreen(self):
        if not self.fullscreen:
            self.window_size = self.screen.get_size()
        self.fullscreen = not self.fullscreen
        self.set_display_mode()
    def run(self):
        while self.running:
            dt = self.clock.tick(settings.FPS) / 1000.0
            self.handle_events()
            self.update(dt)
            self.draw()
        pygame.quit()